#!/usr/bin/env bun
/**
 * Builds and deploys the Worker, uploading secrets from a local env file.
 *
 *   bun scripts/deploy.ts [--env .env.production] [--dry-run] [--force]
 */
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const envFile = args[args.indexOf("--env") + 1] ?? ".env.production";
const dryRun = flag("--dry-run");
const force = flag("--force");

// Must be set or the deployed app cannot sign in or reach its data.
const REQUIRED = [
  "DATABASE_URL",
  "MONGODB_URI",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "GOOGLE_ID",
  "GOOGLE_SECRET",
];
// Inlined into the client bundle at build time, so they are not Worker secrets.
const isBuildTimeOnly = (key: string) =>
  key.startsWith("VITE_") ||
  key.startsWith("NEXT_PUBLIC_") ||
  key === "NODE_ENV";

function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.replace(/^﻿/, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line
      .slice(0, eq)
      .replace(/^export\s+/, "")
      .trim();
    let value = line.slice(eq + 1).trim();
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.lastIndexOf(quote) > 0) {
      value = value.slice(1, value.lastIndexOf(quote));
    } else {
      value = value.replace(/\s+#.*$/, "");
    }
    if (value !== "") out[key] = value;
  }
  return out;
}

function run(cmd: string[], env?: Record<string, string>) {
  console.log(`\n$ ${cmd.join(" ")}`);
  const res = spawnSync(cmd[0], cmd.slice(1), {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, ...env },
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

if (!existsSync(envFile)) {
  console.error(`No env file at ${envFile}. Pass one with --env <file>.`);
  process.exit(1);
}
const vars = parseEnv(readFileSync(envFile, "utf8"));

const missing = REQUIRED.filter((key) => !vars[key]);
if (missing.length) {
  console.error(`Missing in ${envFile}: ${missing.join(", ")}`);
  process.exit(1);
}
const local = Object.entries(vars)
  .filter(([, v]) => /localhost|127\.0\.0\.1/.test(v))
  .map(([k]) => k);
if (local.length && !force) {
  console.error(
    `These point at localhost and would break the deployed app: ${local.join(", ")}\n` +
      "Fix them, or rerun with --force to deploy anyway."
  );
  process.exit(1);
}

const secrets = Object.fromEntries(
  Object.entries(vars).filter(([key]) => !isBuildTimeOnly(key))
);
const buildVars = Object.fromEntries(
  Object.entries(vars).filter(
    ([key]) => isBuildTimeOnly(key) && key !== "NODE_ENV"
  )
);
console.log(`Secrets from ${envFile}: ${Object.keys(secrets).join(", ")}`);
console.log(`Build-time vars: ${Object.keys(buildVars).join(", ") || "none"}`);

run(["bun", "run", "build"], buildVars);

// JSON rather than .env: wrangler expands $VAR inside dotenv values.
const secretsPath = join(tmpdir(), `platform-secrets-${randomUUID()}.json`);
writeFileSync(secretsPath, JSON.stringify(secrets), { mode: 0o600 });
try {
  run([
    "bunx",
    "wrangler",
    "deploy",
    "--secrets-file",
    secretsPath,
    ...(dryRun ? ["--dry-run"] : []),
  ]);
} finally {
  rmSync(secretsPath, { force: true });
}
