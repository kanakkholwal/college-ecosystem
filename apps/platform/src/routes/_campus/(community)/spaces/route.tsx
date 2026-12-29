import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SpacesPending } from "~/features/(campus)/(community)/spaces/shared";
import { canUseSpaces } from "~/lib/spaces/access";
import { redirectTo } from "~/lib/router";
import { metadataHead } from "~/lib/seo";
import { requireSession } from "~/lib/session";

// Decision (product): students and admins only; signed-out visitors go to sign-in and come back.
export const Route = createFileRoute("/_campus/(community)/spaces")({
  beforeLoad: async ({ context, location }) => {
    const session = await requireSession(
      context.queryClient,
      `/auth/sign-in?next=${encodeURIComponent(location.href)}`
    );
    if (!canUseSpaces(session.user)) throw redirectTo("/unauthorized");
  },
  head: () =>
    metadataHead({
      title: "Spaces",
      description: "Posts, polls and confessions from students.",
      robots: { index: false },
    }),
  pendingComponent: SpacesPending,
  component: Outlet,
});
