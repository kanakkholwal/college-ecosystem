import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * bson 7 draws crypto random bytes in ObjectId's static block, and Workers
 * forbid that while modules evaluate. Defer it to the first generated id.
 */
function lazyBsonProcessUnique(): Plugin {
  return {
    name: "lazy-bson-process-unique",
    enforce: "pre",
    transform(code, id) {
      if (!/\/bson\/lib\/bson\.[\w.]*js$/.test(id)) return;
      const eager = "this.PROCESS_UNIQUE = ByteUtils.randomBytes(5);";
      const read = "const PROCESS_UNIQUE = this.PROCESS_UNIQUE;";
      if (!code.includes(eager) || !code.includes(read)) {
        this.warn("bson layout changed; ObjectId may fail on Workers");
        return;
      }
      return code
        .replace(eager, "this.PROCESS_UNIQUE = null;")
        .replace(
          read,
          "const PROCESS_UNIQUE = (this.PROCESS_UNIQUE ??= ByteUtils.randomBytes(5));"
        );
    },
  };
}

export default defineConfig(({ mode }) => {
  // Server code reads `process.env`, so the env files have to be copied into
  // it. Only PUBLIC_ prefixed ones reach `import.meta.env` and the client bundle.
  const env = loadEnv(mode, process.cwd(), "");
  for (const [key, value] of Object.entries(env)) {
    if (key === "NODE_ENV") continue;
    if (process.env[key] === undefined) process.env[key] = value;
  }

  return {
    envPrefix: "PUBLIC_",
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
      ssr: { build: { minify: true } },
    },
    plugins: [
      lazyBsonProcessUnique(),
      tailwindcss(),
      cloudflare({ viteEnvironment: { name: "ssr" } }),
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
