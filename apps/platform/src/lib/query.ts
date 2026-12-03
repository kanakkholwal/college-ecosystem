import { useSuspenseQuery } from "@tanstack/react-query";

/**
 * Stand-in for an async Server Component: suspends until `fn` resolves, and the
 * SSR query integration streams the result to the client so it is not refetched.
 */
export function useServerData<T>(
  key: readonly unknown[],
  fn: () => Promise<T>
): T {
  return useSuspenseQuery({
    queryKey: key,
    // React Query rejects `undefined` as query data.
    queryFn: async () => ((await fn()) ?? null) as T,
  }).data;
}
