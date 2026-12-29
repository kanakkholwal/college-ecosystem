import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Page from "~/features/[moderator]/(admin)/events/new/page";
import { metadata } from "~/features/[moderator]/(admin)/events/new/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_admin/events/new/")({
  head: () => metadataHead(metadata),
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
