import { Pool } from "@neondatabase/serverless";
import { getRequest } from "@tanstack/react-start/server";
import { onWorkers } from "~/lib/runtime";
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
let sharedDb: Db | null = null;

/**
 * Decision (architecture): a shared pool on Node; a pool per request on Workers, which cannot
 * reuse a socket another request opened. The Pool (not neon-http) keeps transactions working.
 */
function current(): Db {
  let request: Request | null = null;
  // On Node one shared pool serves every request; only Workers needs one per request.
  if (onWorkers) {
    try {
      request = getRequest();
    } catch {
      // Outside a request (scripts, drizzle-kit).
    }
  }
  if (!request) {
    sharedDb ??= createDb();
    return sharedDb;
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
