import { createKvAdapter } from "./adapters/kv";
import { createMemoryAdapter } from "./adapters/memory";
import type { CacheAdapter } from "./types";

export type { CacheAdapter } from "./types";

let adapter: CacheAdapter | null = null;

/** KV when the Worker has a `CACHE_KV` binding, otherwise an in-isolate map. */
async function resolve(): Promise<CacheAdapter> {
  if (adapter) return adapter;
  try {
    const { env } = await import("cloudflare:workers");
    const kv = (env as { CACHE_KV?: KVNamespace }).CACHE_KV;
    adapter = kv ? createKvAdapter(kv) : createMemoryAdapter();
  } catch {
    // Not on Workers (bun scripts, tests).
    adapter = createMemoryAdapter();
  }
  return adapter;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    return await (await resolve()).get<T>(key);
  } catch {
    return null;
  }
}

export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds?: number
): Promise<boolean> {
  return (await resolve()).set(key, value, ttlSeconds);
}

export async function cacheDel(key: string): Promise<boolean> {
  return (await resolve()).del(key);
}

export async function cacheClear(): Promise<boolean> {
  return (await resolve()).clear();
}

/** Synchronous by contract; true once an adapter is resolved, and before that too, since every adapter degrades to a miss. */
export function cacheAvailable(): boolean {
  return adapter?.available() ?? true;
}
