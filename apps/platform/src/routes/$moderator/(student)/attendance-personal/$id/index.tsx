import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(student)/attendance-personal/[id]/page";
import { metadata } from "~/features/[moderator]/(student)/attendance-personal/[id]/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/[moderator]/(student)/attendance-personal/[id]/loading";
import NotFound from "~/features/[moderator]/not-found";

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
