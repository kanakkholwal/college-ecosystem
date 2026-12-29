import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Pending from "~/features/[moderator]/(student)/attendance-personal/[id]/loading";
import Page from "~/features/[moderator]/(student)/attendance-personal/[id]/page";
import { metadata } from "~/features/[moderator]/(student)/attendance-personal/[id]/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute(
  "/$moderator/(student)/attendance-personal/$id/"
)({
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
