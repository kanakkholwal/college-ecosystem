import { createFileRoute, redirect } from "@tanstack/react-router";

// Announcements became the Notice board; old links keep working.
export const Route = createFileRoute("/_campus/(community)/announcements/")({
  beforeLoad: () => {
    throw redirect({ to: "/notice-board", statusCode: 301 });
  },
});
