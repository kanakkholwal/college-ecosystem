import { createFileRoute } from "@tanstack/react-router";
import { NoticePage } from "~/features/(campus)/(community)/notice-board/notice";

export const Route = createFileRoute("/_campus/(community)/notice-board/$id/")({
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();
  return <NoticePage id={id} />;
}
