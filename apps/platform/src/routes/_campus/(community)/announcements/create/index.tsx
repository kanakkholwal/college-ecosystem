import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_campus/(community)/announcements/create/"
)({
  beforeLoad: () => {
    throw redirect({ to: "/notice-board/new", statusCode: 301 });
  },
});
