import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Page from "~/features/[moderator]/(admin)/events/[id]/edit/page";
import { metadata } from "~/features/[moderator]/(admin)/events/[id]/edit/page.meta";
import Pending from "~/features/[moderator]/(admin)/events/[id]/loading";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_admin/events/$id/edit/")({
  head: () => metadataHead(metadata),
  pendingComponent: Pending,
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
