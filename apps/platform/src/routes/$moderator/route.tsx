import {
  createFileRoute,
  notFound,
  Outlet,
  rootRouteId,
} from "@tanstack/react-router";
import { ALLOWED_ROLES } from "~/constants";
import ErrorView from "~/features/[moderator]/error";
import DashboardLayout from "~/features/[moderator]/layout";
import NotFound from "~/features/[moderator]/not-found";
import { getModeratorShellFn } from "~/lib/moderator-shell";
import { redirectTo } from "~/lib/router";
import {
  checkAuthorization,
  type DashboardRoute,
  SIGN_IN_PATH,
} from "~/middleware.setting";
import { changeCase } from "~/utils/string";

export const Route = createFileRoute("/$moderator")({
  beforeLoad: async ({ params, context }) => {
    const { moderator } = params;
    // Any unknown top-level path lands here; the root 404 keeps it in the site shell.
    if (!ALLOWED_ROLES.includes(moderator as (typeof ALLOWED_ROLES)[number])) {
      throw notFound({ routeId: rootRouteId });
    }
    // Throws on lookup failure so an outage shows the error boundary, not a sign-in redirect.
    const session = await context.queryClient.fetchQuery({
      queryKey: ["moderator-shell"],
      queryFn: () => getModeratorShellFn(),
      staleTime: 60_000,
    });
    if (!session) {
      throw redirectTo(
        `${SIGN_IN_PATH}?next=${encodeURIComponent(`/${moderator}`)}`
      );
    }
    const authCheck = checkAuthorization(moderator as DashboardRoute, session);
    if (!authCheck.authorized) {
      // checkAuthorization can hand back a bare role name ("student"), so normalise it.
      const destination = authCheck.redirect?.destination;
      throw redirectTo(
        destination
          ? destination.startsWith("/")
            ? destination
            : `/${destination}`
          : `/unauthorized?target=${encodeURIComponent(`/${moderator}`)}`
      );
    }
    return { session };
  },
  head: ({ params }) => ({
    meta: [
      { title: `${changeCase(params.moderator, "title")} Dashboard` },
      { name: "description", content: `Dashboard for ${params.moderator}` },
    ],
  }),
  errorComponent: ErrorView,
  notFoundComponent: NotFound,
  component: RouteComponent,
});

function RouteComponent() {
  const { moderator } = Route.useParams();
  const { session } = Route.useRouteContext();
  return (
    <DashboardLayout moderator={moderator} session={session}>
      <Outlet />
    </DashboardLayout>
  );
}
