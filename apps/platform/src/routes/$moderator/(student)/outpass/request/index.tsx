import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(student)/outpass/request/page";
import { metadata } from "~/features/[moderator]/(student)/outpass/request/page.meta";
import { metadataHead } from "~/lib/seo";
import NotFound from "~/features/[moderator]/not-found";

export const Route = createFileRoute("/$moderator/(student)/outpass/request/")({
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
