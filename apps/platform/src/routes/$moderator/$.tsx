import { createFileRoute, notFound } from "@tanstack/react-router";

// Unknown dashboard paths 404 inside the shell via the $moderator not-found view.
export const Route = createFileRoute("/$moderator/$")({
  loader: () => {
    throw notFound();
  },
});
