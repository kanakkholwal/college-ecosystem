import { createFileRoute } from "@tanstack/react-router";
import { NoticeBoard } from "~/features/(campus)/(community)/notice-board/board";

export const Route = createFileRoute("/_campus/(community)/notice-board/")({
  component: RouteComponent,
});

function RouteComponent() {
  const search = Route.useSearch() as Record<string, string | undefined>;
  return (
    <NoticeBoard category={search.category} unread={search.unread === "1"} />
  );
}
