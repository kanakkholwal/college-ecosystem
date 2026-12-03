#!/usr/bin/env bun
/**
 * Verification harness for the TanStack Start migration.
 *
 * Runs every gate for a phase and writes a pass/fail summary to
 * `.local/verify.log`. Safe to run in the background while code changes land.
 *
 *   bun scripts/verify.ts [--phase 0] [--skip-servers]
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const platform = join(root, "apps", "platform");
const outDir = join(root, ".local");
const logFile = join(outDir, "verify.log");

const args = process.argv.slice(2);
const skipServers = args.includes("--skip-servers");
const phaseArg = args.indexOf("--phase");
const phase = phaseArg >= 0 ? args[phaseArg + 1] : "unknown";

type Result = {
  name: string;
  status: "PASS" | "FAIL" | "SKIP";
  detail: string;
};
const results: Result[] = [];

function record(name: string, status: Result["status"], detail: string) {
  results.push({ name, status, detail });
  const line = `[${status}] ${name}: ${detail}`;
  console.log(line);
}

function run(
  name: string,
  cmd: string[],
  cwd: string,
  timeoutMs = 900_000
): Promise<{ code: number; out: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd[0], cmd.slice(1), { cwd, shell: false });
    let out = "";
    const timer = setTimeout(() => {
      child.kill();
      out += "\n[timed out]";
    }, timeoutMs);
    child.stdout.on("data", (d) => {
      out += d;
    });
    child.stderr.on("data", (d) => {
      out += d;
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, out });
    });
  });
}

async function waitForServer(url: string, tries = 60): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (res.ok) return true;
    } catch {
      // Server is still booting.
    }
    await Bun.sleep(1000);
  }
  return false;
}

/** Vite spawns node and workerd children, so the whole tree has to go. */
function killTree(pid: number) {
  if (process.platform === "win32") {
    spawn("taskkill", ["/T", "/F", "/PID", String(pid)], { shell: false });
    return;
  }
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    // Already gone.
  }
}

/** Anything still holding the port would answer for the next run. */
function killPort(port: number) {
  if (process.platform !== "win32") return;
  const netstat = spawnSync("netstat", ["-ano"], { encoding: "utf8" });
  const pids = new Set<string>();
  for (const line of (netstat.stdout ?? "").split("\n")) {
    const parts = line.trim().split(/\s+/);
    // TCP    0.0.0.0:3655    0.0.0.0:0    LISTENING    12345
    if (parts.length < 5 || !/^(TCP|UDP)$/i.test(parts[0])) continue;
    const local = parts[1];
    const localPort = Number(local.slice(local.lastIndexOf(":") + 1));
    if (localPort !== port) continue;
    const pid = Number(parts[parts.length - 1]);
    if (!pid || pid === 0 || pid === process.pid) continue;
    pids.add(String(pid));
  }
  for (const pid of pids) {
    spawn("taskkill", ["/T", "/F", "/PID", pid], { shell: false });
  }
}

async function smoke(label: string, port: number, cmd: string[]) {
  const child = spawn(cmd[0], cmd.slice(1), {
    cwd: platform,
    shell: false,
    detached: process.platform !== "win32",
  });
  let log = "";
  child.stdout.on("data", (d) => {
    log += d;
  });
  child.stderr.on("data", (d) => {
    log += d;
  });
  try {
    const up = await waitForServer(`http://localhost:${port}/`);
    if (!up) {
      record(
        label,
        "FAIL",
        `server never answered on :${port}\n${log.slice(-2000)}`
      );
      return;
    }
    const page = await fetch(`http://localhost:${port}/`);
    const html = await page.text();
    if (page.status !== 200) {
      record(label, "FAIL", `status ${page.status}`);
      return;
    }
    const cssMatch = html.match(/href="([^"]+\.css)"/);
    let cssNote = "no css link found";
    if (cssMatch) {
      const css = await fetch(`http://localhost:${port}${cssMatch[1]}`);
      const body = await css.text();
      cssNote = `css ${cssMatch[1]} status ${css.status} bytes ${body.length}`;
      if (!css.ok) {
        record(label, "FAIL", `${cssNote}\n${log.slice(-1500)}`);
        return;
      }
    }
    record(label, "PASS", `status 200, html ${html.length} bytes, ${cssNote}`);
  } finally {
    if (child.pid) killTree(child.pid);
    killPort(port);
    // Give the port a moment to come free before the next server binds it.
    await Bun.sleep(1500);
  }
}

const started = Date.now();

const lint = await run(
  "biome lint",
  ["bunx", "biome", "lint", "apps/platform"],
  root
);
record(
  "biome lint",
  lint.code === 0 ? "PASS" : "FAIL",
  lint.code === 0 ? "no errors" : lint.out.slice(-2000)
);

const types = await run("tsc --noEmit", ["bunx", "tsc", "--noEmit"], platform);
record(
  "tsc --noEmit",
  types.code === 0 ? "PASS" : "FAIL",
  types.code === 0 ? "clean" : types.out.slice(-3000)
);

const build = await run("vite build", ["bunx", "vite", "build"], platform);
record(
  "vite build",
  build.code === 0 ? "PASS" : "FAIL",
  build.code === 0 ? "built" : build.out.slice(-3000)
);

if (!skipServers) {
  // Unique ports per run, so a leftover server from an earlier run cannot
  // answer for this one.
  const devPort = 3300 + Math.floor(Math.random() * 400);
  const previewPort = devPort + 1;
  await smoke("dev server smoke", devPort, [
    "bunx",
    "vite",
    "dev",
    "--port",
    String(devPort),
  ]);
  await smoke("preview server smoke", previewPort, [
    "bunx",
    "vite",
    "preview",
    "--port",
    String(previewPort),
  ]);
}

const failed = results.filter((r) => r.status === "FAIL");
const summary = [
  `# verify report (phase ${phase})`,
  `finished in ${Math.round((Date.now() - started) / 1000)}s`,
  "",
  ...results.map((r) => `- ${r.status} ${r.name}: ${r.detail}`),
  "",
  failed.length === 0 ? "RESULT: PASS" : `RESULT: FAIL (${failed.length})`,
  "",
].join("\n");

mkdirSync(outDir, { recursive: true });
writeFileSync(logFile, summary);
console.log(`\n${summary}`);
console.log(`report written to ${logFile}`);
process.exit(failed.length === 0 ? 0 : 1);
