import { createFileRoute } from "@tanstack/react-router";
import { SpacePostPage } from "~/features/(campus)/(community)/spaces/post";

export const Route = createFileRoute("/_campus/(community)/spaces/$slug/$postId/")({
  component: RouteComponent,
});

function RouteComponent() {
  const { postId } = Route.useParams();
  return <SpacePostPage postId={postId} />;
}
