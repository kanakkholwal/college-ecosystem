import { edgeGet, edgeSet } from "./edge";
import { cacheGet, cacheSet } from "./index";

// KV copies are global; the edge copy in front of them is per data centre and capped at this.
const EDGE_TTL = 300;

/**
 * Reads `key` from the edge cache, then KV, or runs `fn` and stores the result for `ttl` seconds.
 * A null (source down) is stored for `missTtl` only, so an outage retries soon without hammering the API.
 */
export async function cached<T>(
  key: string,
  ttl: number,
  fn: () => Promise<T | null>,
  missTtl = 300
): Promise<T | null> {
  const near = await edgeGet<{ value: T | null }>(key);
  if (near) return near.value;
  const hit = await cacheGet<{ value: T | null }>(key);
  if (hit) {
    await edgeSet(key, hit, Math.min(EDGE_TTL, ttl));
    return hit.value;
  }
  const value = await fn().catch((error) => {
    console.error(`[cache] ${key} failed:`, error);
    return null;
  });
  const entryTtl = value === null ? missTtl : ttl;
  await Promise.all([
    cacheSet(key, { value }, entryTtl).catch(() => false),
    edgeSet(key, { value }, Math.min(EDGE_TTL, entryTtl)),
  ]);
  return value;
}
