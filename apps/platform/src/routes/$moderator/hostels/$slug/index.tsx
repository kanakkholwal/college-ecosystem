import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/hostels/[slug]/page";
import NotFound from "~/features/[moderator]/not-found";
import Pending from "~/features/[moderator]/hostels/[slug]/loading";

export const Route = createFileRoute("/$moderator/hostels/$slug/")({
  notFoundComponent: NotFound,
  pendingComponent: Pending,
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
