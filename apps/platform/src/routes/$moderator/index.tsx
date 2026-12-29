import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { DashboardPending } from "~/features/[moderator]/dashboards/skeletons";
import ErrorView from "~/features/[moderator]/error";
import NotFound from "~/features/[moderator]/not-found";
import Page from "~/features/[moderator]/page";

export const Route = createFileRoute("/$moderator/")({
  errorComponent: ErrorView,
  pendingComponent: DashboardPending,
  notFoundComponent: NotFound,
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  const searchParams = Route.useSearch();
  return (
    <Page
      {...({ params, searchParams } as unknown as ComponentProps<typeof Page>)}
    />
  );
}
