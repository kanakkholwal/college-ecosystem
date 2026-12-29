import { defineConfig } from "drizzle-kit";

import { loadEnv } from "vite";

// Determine environment
const env = process.env.NODE_ENV || "development";
const isProd = env === "production";
console.log(`🚀 Running in ${env} mode`);

// Same .env resolution the app uses through Vite.
for (const [key, value] of Object.entries(loadEnv(env, process.cwd(), ""))) {
  process.env[key] ??= value;
}

// generate and check never connect, so they run without a database; migrations go through
// scripts/migrate.ts, which needs DATABASE_URL.
const dbUrl = process.env.DATABASE_URL ?? "postgres://unset@localhost/unset";
console.log(
  `📦 Using database: ${isProd ? "prodDB" : dbUrl.split("@")[1] || "local"}`
);

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./migrations",
  dbCredentials: {
    url: dbUrl,
    ssl:
      env === "production"
        ? {
            rejectUnauthorized: false,
          }
        : false,
  },
});
