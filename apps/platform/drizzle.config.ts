import { defineConfig } from "drizzle-kit";

import { loadEnv } from "vite";

// Determine environment
const env = process.env.NODE_ENV || "development";
const isProd = env === "production";
console.log(`🚀 Running in ${env} mode`);

// Load environment-specific .env file manually
const envFile = isProd ? ".env.production" : ".env.development";

// Same .env resolution the app uses through Vite.
for (const [key, value] of Object.entries(loadEnv(env, process.cwd(), ""))) {
  process.env[key] ??= value;
}

const dbUrl = process.env.DATABASE_URL;

if (!dbUrl) {
  throw new Error(`DATABASE_URL not found in ${envFile}`);
}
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
