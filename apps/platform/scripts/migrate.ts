#!/usr/bin/env bun
/**
 * Applies migrations/ to DATABASE_URL. Used by CD before each deploy and by `bun run db:migrate:dev`.
 * Reads the same .env files as the app for NODE_ENV (none in CI, where DATABASE_URL is a secret).
 */
import { Pool } from "@neondatabase/serverless";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { migrate as migrateNeon } from "drizzle-orm/neon-serverless/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { loadEnv } from "vite";

const MIGRATIONS = "./migrations";
const env = process.env.NODE_ENV || "development";
for (const [key, value] of Object.entries(loadEnv(env, process.cwd(), ""))) {
  process.env[key] ??= value;
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

type Db = {
  query: (
    text: string,
    params?: unknown[]
  ) => Promise<Record<string, unknown>[]>;
  migrate: () => Promise<void>;
  close: () => Promise<void>;
};

// Neon's driver speaks WebSocket to Neon only; a plain Postgres (docker-compose, local) uses postgres.js.
function connect(databaseUrl: string): Db {
  if (new URL(databaseUrl).hostname.endsWith(".neon.tech")) {
    const pool = new Pool({ connectionString: databaseUrl });
    return {
      query: async (text, params) => (await pool.query(text, params)).rows,
      migrate: () =>
        migrateNeon(drizzleNeon({ client: pool }), {
          migrationsFolder: MIGRATIONS,
        }),
      close: () => pool.end(),
    };
  }
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  return {
    query: (text, params) =>
      sql.unsafe(text, params as postgres.ParameterOrJSON<never>[]),
    migrate: () =>
      migratePostgres(drizzlePostgres(sql), { migrationsFolder: MIGRATIONS }),
    close: () => sql.end(),
  };
}

const db = connect(url);
try {
  // Decision (architecture): databases created by drizzle-kit push before migrations existed
  // already match 0000_baseline, so it is recorded as applied there instead of being run.
  const [baseline] = readMigrationFiles({ migrationsFolder: MIGRATIONS });
  await db.query("create schema if not exists drizzle");
  await db.query(
    "create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)"
  );
  const [state] = await db.query(
    "select to_regclass('public.users') is not null as has_schema, exists (select 1 from drizzle.__drizzle_migrations where hash = $1) as recorded",
    [baseline.hash]
  );
  if (state.has_schema && !state.recorded) {
    await db.query(
      "insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)",
      [baseline.hash, baseline.folderMillis]
    );
    console.log("Recorded 0000_baseline as applied (schema already present)");
  }

  await db.migrate();
  const [count] = await db.query(
    "select count(*)::int as n from drizzle.__drizzle_migrations"
  );
  console.log(`Migrations up to date (${count.n} recorded)`);
} finally {
  await db.close();
}
