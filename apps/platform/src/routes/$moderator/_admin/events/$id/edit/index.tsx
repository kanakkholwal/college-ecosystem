import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page, {
  metadata,
} from "~/features/[moderator]/(admin)/events/[id]/edit/page";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/[moderator]/(admin)/events/[id]/loading";
import NotFound from "~/features/[moderator]/not-found";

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
