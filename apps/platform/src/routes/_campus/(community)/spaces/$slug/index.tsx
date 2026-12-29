import { createFileRoute } from "@tanstack/react-router";
import { SpacesFeed } from "~/features/(campus)/(community)/spaces/feed";
import { parsePage, parseSort } from "~/features/(campus)/(community)/spaces/shared";

export const Route = createFileRoute("/_campus/(community)/spaces/$slug/")({
  component: RouteComponent,
});

function RouteComponent() {
  const { slug } = Route.useParams();
  const search = Route.useSearch() as Record<string, string | undefined>;
  return <SpacesFeed slug={slug} sort={parseSort(search.sort)} page={parsePage(search.page)} />;
}
