import { createFileRoute } from "@tanstack/react-router";
import { NoticeComposer } from "~/features/(campus)/(community)/notice-board/composer";

export const Route = createFileRoute("/_campus/(community)/notice-board/new/")({
  component: NoticeComposer,
});
