import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

const BSON_FILE = /[\\/]bson[\\/]lib[\\/]bson\.[\w.]*js$/;

/**
 * bson 7 draws crypto random bytes in ObjectId's static block, which Workers forbid while modules
 * evaluate, and probes `node:v8`, which the dev module runner cannot load. Defer the first, drop the second.
 */
function patchBson(code: string): string | undefined {
  const eager = "this.PROCESS_UNIQUE = ByteUtils.randomBytes(5);";
  const read = "const PROCESS_UNIQUE = this.PROCESS_UNIQUE;";
  if (!code.includes(eager) || !code.includes(read)) return undefined;
  return code
    .replace(eager, "this.PROCESS_UNIQUE = null;")
    .replace(
      read,
      "const PROCESS_UNIQUE = (this.PROCESS_UNIQUE ??= ByteUtils.randomBytes(5));"
    )
    .replace("globalThis?.process?.getBuiltinModule?.('v8') ?? {}", "{}");
}

function lazyBson(): Plugin {
  return {
    name: "lazy-bson",
    enforce: "pre",
    transform(code, id) {
      if (!BSON_FILE.test(id)) return;
      const patched = patchBson(code);
      if (!patched)
        this.warn("bson layout changed; ObjectId may fail on Workers");
      return patched;
    },
  };
}

const RUNTIME_FILE_DEPS = ["@context-dot-dev/tablextract", "pdfjs-dist"];

export default defineConfig(({ mode, command }) => {
  // Server code reads `process.env`, so the env files have to be copied into
  // it. Only NEXT_PUBLIC_ prefixed ones reach `import.meta.env` and the client bundle.
  const env = loadEnv(mode, process.cwd(), "");
  for (const [key, value] of Object.entries(env)) {
    if (key === "NODE_ENV") continue;
    if (process.env[key] === undefined) process.env[key] = value;
  }

  // Decision (architecture): Node (Docker on Azure) is the default target; Workers is opt-in
  // until the Mongo access pattern suits it. DEPLOY_TARGET=cloudflare builds the Worker.
  const target = process.env.DEPLOY_TARGET ?? env.DEPLOY_TARGET ?? "node";
  const onCloudflare = target === "cloudflare";

  return {
    envPrefix: "NEXT_PUBLIC_",
    server: {
      port: 3000,
    },
    resolve: {
      tsconfigPaths: true,
      alias: {
        "whatwg-url": fileURLToPath(
          new URL("./src/lib/shims/whatwg-url.ts", import.meta.url)
        ),
      },
    },
    environments: {
      // Workers cap the upload at 3 MB gzipped on the free plan; Vite skips SSR minification by default.
      ssr: {
        build: { minify: true },
        // Build only: bundle every dependency so packages keep their nested versions (better-auth
        // needs zod 4, the app zod 3) and the image needs no node_modules. Dev on Node would then
        // evaluate CJS packages as ESM ("module is not defined").
        // tablextract and pdfjs read their model and worker from node_modules at runtime, so the
        // Node image ships them unbundled (see Dockerfile); on Workers the import fails and
        // parsing falls back to the vision model.
        ...(command === "build" && {
          resolve: {
            noExternal: true,
            ...(!onCloudflare && { external: RUNTIME_FILE_DEPS }),
          },
        }),
        // Dev pre-bundles deps with rolldown, which skips the Vite plugin above.
        optimizeDeps: {
          rolldownOptions: {
            plugins: [
              {
                name: "lazy-bson-deps",
                transform: (code: string, id: string) =>
                  BSON_FILE.test(id) ? patchBson(code) : undefined,
              },
            ],
          },
        },
      },
    },
    plugins: [
      lazyBson(),
      tailwindcss(),
      onCloudflare && cloudflare({ viteEnvironment: { name: "ssr" } }),
      tanstackStart({
        importProtection: {
          // Server-only drivers; a client import means a server helper leaked into a component.
          client: {
            specifiers: [
              "mongoose",
              "mongodb",
              "nodemailer",
              "ioredis",
              "@neondatabase/serverless",
            ],
          },
        },
      }),
      viteReact(),
    ],
  };
});
