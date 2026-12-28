import { cacheGet, cacheSet } from "./index";

/**
 * Reads `key` from the cache layer or runs `fn` and stores the result for `ttl` seconds.
 * A null (source down) is stored for `missTtl` only, so an outage retries soon without hammering the API.
 */
export async function cached<T>(
  key: string,
  ttl: number,
  fn: () => Promise<T | null>,
  missTtl = 300
): Promise<T | null> {
  const hit = await cacheGet<{ value: T | null }>(key);
  if (hit) return hit.value;
  const value = await fn().catch((error) => {
    console.error(`[cache] ${key} failed:`, error);
    return null;
  });
  await cacheSet(key, { value }, value === null ? missTtl : ttl).catch(
    () => false
  );
  return value;
}
