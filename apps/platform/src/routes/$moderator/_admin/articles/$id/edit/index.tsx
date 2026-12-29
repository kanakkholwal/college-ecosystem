import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(admin)/articles/[id]/edit/page";
import { metadata } from "~/features/[moderator]/(admin)/articles/[id]/edit/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_admin/articles/$id/edit/")({
  head: () => metadataHead(metadata),
  notFoundComponent: NotFound,
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return <Page params={params} />;
}
