import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(student)/outpass/page";
import { metadata } from "~/features/[moderator]/(student)/outpass/page.meta";
import { metadataHead } from "~/lib/seo";
import NotFound from "~/features/[moderator]/not-found";
import Pending from "~/features/[moderator]/(student)/outpass/loading";

export const Route = createFileRoute("/$moderator/(student)/outpass/")({
  head: () => metadataHead(metadata),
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
