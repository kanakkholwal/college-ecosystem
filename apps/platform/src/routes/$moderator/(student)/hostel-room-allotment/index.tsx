import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(student)/hostel-room-allotment/page";
import NotFound from "~/features/[moderator]/not-found";

export const Route = createFileRoute(
  "/$moderator/(student)/hostel-room-allotment/"
)({
  notFoundComponent: NotFound,
  component: Page,
});
