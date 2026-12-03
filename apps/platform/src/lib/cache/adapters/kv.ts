import type { CacheAdapter } from "../types";

// Cloudflare rejects an expirationTtl below 60 seconds.
const KV_MIN_TTL = 60;
const GEN_KEY = "cache:gen";
const GEN_REFRESH_MS = 30_000;

/**
 * KV has no flush, so keys carry a generation prefix and `clear()` bumps it;
 * old keys become unreachable and expire on their own TTL.
 */
export function createKvAdapter(kv: KVNamespace): CacheAdapter {
  let gen: string | null = null;
  let genReadAt = 0;

  async function prefix() {
    if (gen === null || Date.now() - genReadAt > GEN_REFRESH_MS) {
      gen = (await kv.get(GEN_KEY)) ?? "0";
      genReadAt = Date.now();
    }
    return `cache:v${gen}:`;
  }

  return {
    consistency: "eventual",
    async get<T>(key: string) {
      try {
        return await kv.get<T>((await prefix()) + key, "json");
      } catch (err) {
        console.error("[cache:kv] get failed", err);
        return null;
      }
    },
    async set(key, value, ttlSeconds) {
      try {
        await kv.put((await prefix()) + key, JSON.stringify(value), {
          expirationTtl: ttlSeconds
            ? Math.max(KV_MIN_TTL, Math.ceil(ttlSeconds))
            : undefined,
        });
        return true;
      } catch (err) {
        console.error("[cache:kv] set failed", err);
        return false;
      }
    },
    async del(key) {
      try {
        await kv.delete((await prefix()) + key);
        return true;
      } catch {
        return false;
      }
    },
    async clear() {
      try {
        const next = String(Number((await kv.get(GEN_KEY)) ?? "0") + 1);
        await kv.put(GEN_KEY, next);
        gen = next;
        genReadAt = Date.now();
        return true;
      } catch (err) {
        console.error("[cache:kv] clear failed", err);
        return false;
      }
    },
    available: () => true,
  };
}
