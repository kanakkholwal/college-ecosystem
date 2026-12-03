import {
  type QueryClient,
  queryOptions,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import type { Session } from "~/auth";
import { getSession, getSessionOrThrow } from "~/auth/server";
import { redirectTo } from "~/lib/router";

export const getSessionFn = createServerFn({ method: "GET" }).handler(
  async () => (await getSession()) as Session | null
);

/** Throws on a failed lookup, so an outage reaches the error boundary instead of the sign-in page. */
export const getSessionOrThrowFn = createServerFn({ method: "GET" }).handler(
  async () => (await getSessionOrThrow()) as Session | null
);

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: () => getSessionFn(),
  staleTime: 60_000,
});

export function useSession(): Session | null {
  return useSuspenseQuery(sessionQuery).data;
}

/** For a route's `beforeLoad`: the session, or a redirect to `signInHref` when signed out. */
export async function requireSession(
  queryClient: QueryClient,
  signInHref: string
): Promise<Session> {
  const session = await queryClient.fetchQuery({
    queryKey: ["session", "strict"],
    queryFn: () => getSessionOrThrowFn(),
    staleTime: 60_000,
  });
  if (!session) throw redirectTo(signInHref);
  return session;
}
