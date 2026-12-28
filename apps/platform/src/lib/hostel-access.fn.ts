import { createServerFn } from "@tanstack/react-start";
import {
  authorizeHostelManager,
  getHostelSession,
  isCampusWide,
} from "~/lib/hostel-access";

/** Serialisable result of the hostel-manager gate, for route loaders. */
export const checkHostelManagerFn = createServerFn({ method: "GET" })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const access = await authorizeHostelManager(slug);
    if (access.ok) {
      return {
        ok: true as const,
        scope: access.scope,
        hostel: access.hostel,
      };
    }
    return { ok: false as const, status: access.status, error: access.error };
  });

export const isCampusWideFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const session = await getHostelSession();
    return !!session?.user && isCampusWide(session.user);
  }
);
