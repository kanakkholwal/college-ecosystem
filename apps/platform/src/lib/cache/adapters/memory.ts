import type { CacheAdapter } from "../types";

// Per isolate on Workers, so entries are neither shared nor durable: a best-effort hot cache.
const MAX_ENTRIES = 500;

export function createMemoryAdapter(): CacheAdapter {
  const store = new Map<string, { value: string; expires: number }>();
  return {
    consistency: "eventual",
    async get<T>(key: string) {
      const hit = store.get(key);
      if (!hit) return null;
      if (hit.expires && hit.expires < Date.now()) {
        store.delete(key);
        return null;
      }
      return JSON.parse(hit.value) as T;
    },
    async set(key, value, ttlSeconds) {
      if (store.size >= MAX_ENTRIES) {
        const oldest = store.keys().next().value;
        if (oldest !== undefined) store.delete(oldest);
      }
      store.set(key, {
        value: JSON.stringify(value),
        expires: ttlSeconds ? Date.now() + ttlSeconds * 1000 : 0,
      });
      return true;
    },
    async del(key) {
      return store.delete(key);
    },
    async clear() {
      store.clear();
      return true;
    },
    available: () => true,
  };
}
