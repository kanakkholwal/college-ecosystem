import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import NotFound from "~/features/[moderator]/not-found";
import Page from "~/features/[moderator]/settings/page";
import { metadata } from "~/features/[moderator]/settings/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/settings/")({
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
