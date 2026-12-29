import { createFileRoute } from "@tanstack/react-router";
import { NewSpacePost } from "~/features/(campus)/(community)/spaces/new";

export const Route = createFileRoute("/_campus/(community)/spaces/new/")({
  component: RouteComponent,
});

function RouteComponent() {
  const search = Route.useSearch() as Record<string, string | undefined>;
  return <NewSpacePost initialSpace={search.space} />;
}
