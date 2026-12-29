import { createFileRoute } from "@tanstack/react-router";
import { NoticeComposer } from "~/features/(campus)/(community)/notice-board/composer";

export const Route = createFileRoute(
  "/_campus/(community)/notice-board/$id/edit/"
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();
  return <NoticeComposer id={id} />;
}
