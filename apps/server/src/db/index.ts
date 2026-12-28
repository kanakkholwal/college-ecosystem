import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const connect = (url: string) =>
  drizzle({ client: neon(url), casing: "snake_case", schema });
type Db = ReturnType<typeof connect>;

let instance: Db | null = null;
let connectedUrl = "";

/** Call at the top of every fetch and queue invocation; Workers only expose env per request. */
export function configureDb(url: string) {
  if (!url) throw new Error("DATABASE_URL is required");
  if (instance && url === connectedUrl) return;
  instance = connect(url);
  connectedUrl = url;
}

// neon-http (one HTTP request per query, no socket to keep alive) suits short Worker invocations.
export const db = new Proxy({} as Db, {
  get(_, key) {
    if (!instance) throw new Error("configureDb() was not called");
    const value = Reflect.get(instance, key, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
