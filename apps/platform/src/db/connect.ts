import { Pool } from "@neondatabase/serverless";
import { getRequest } from "@tanstack/react-start/server";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

function createDb() {
  return drizzle({
    client: new Pool({ connectionString: process.env.DATABASE_URL }),
    casing: "snake_case",
    schema,
  });
}

type Db = ReturnType<typeof createDb>;

const byRequest = new WeakMap<Request, Db>();
let scriptDb: Db | null = null;

/**
 * Decision (architecture): a pool per request. Workers cannot reuse a socket
 * opened by another request, so a shared Pool fails with "Connection
 * terminated". The Pool, not neon-http, keeps interactive transactions working.
 */
function current(): Db {
  let request: Request | null = null;
  try {
    request = getRequest();
  } catch {
    // Outside a request (bun scripts, drizzle-kit).
  }
  if (!request) {
    scriptDb ??= createDb();
    return scriptDb;
  }
  let db = byRequest.get(request);
  if (!db) {
    db = createDb();
    byRequest.set(request, db);
  }
  return db;
}

export const db = new Proxy({} as Db, {
  get(_, prop) {
    const target = current();
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
