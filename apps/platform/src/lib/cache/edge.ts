// Decision (architecture): the Workers Cache API backs high-cardinality, short-lived keys (one per
// search, one per roll number). It has no daily quota, unlike KV's 1k writes/day on the free plan,
// but it is per data centre: a delete only clears the local copy, so TTLs stay short.
// On workers.dev and outside Workers it is absent or a no-op, which reads as a miss.

const ORIGIN = "https://edge-cache.internal/";

function store(): Cache | null {
  const c = (globalThis as { caches?: CacheStorage & { default?: Cache } })
    .caches;
  return c?.default ?? null;
}

const toRequest = (key: string) =>
  new Request(ORIGIN + encodeURIComponent(key));

export async function edgeGet<T>(key: string): Promise<T | null> {
  try {
    const hit = await store()?.match(toRequest(key));
    return hit ? ((await hit.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function edgeSet(
  key: string,
  value: unknown,
  ttlSeconds: number
): Promise<void> {
  try {
    await store()?.put(
      toRequest(key),
      new Response(JSON.stringify(value), {
        headers: {
          "content-type": "application/json",
          "cache-control": `public, max-age=${Math.max(1, Math.ceil(ttlSeconds))}`,
        },
      })
    );
  } catch {
    // A cache write must never fail the request.
  }
}

export async function edgeDel(key: string): Promise<void> {
  try {
    await store()?.delete(toRequest(key));
  } catch {
    // Local copy only; the short TTL bounds staleness elsewhere.
  }
}
