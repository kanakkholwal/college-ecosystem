import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Page from "~/features/[moderator]/(higher_roles)/rooms/page";
import { metadata } from "~/features/[moderator]/(higher_roles)/rooms/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_higher_roles/rooms/")({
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
