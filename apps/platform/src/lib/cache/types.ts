/** Every method resolves to a fallback instead of throwing: a cache outage is a miss. */
export interface CacheAdapter {
  readonly consistency: "eventual" | "strong";
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<boolean>;
  del(key: string): Promise<boolean>;
  clear(): Promise<boolean>;
  available(): boolean;
}
