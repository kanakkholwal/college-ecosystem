import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(student)/hostel-room-allotment/page";
import NotFound from "~/features/[moderator]/not-found";
import Pending from "~/features/[moderator]/(student)/hostel-room-allotment/loading";

export const Route = createFileRoute(
  "/$moderator/(student)/hostel-room-allotment/"
)({
  notFoundComponent: NotFound,
  pendingComponent: Pending,
  component: Page,
});
