import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(admin)/notices/page";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_admin/notices/")({
  head: () =>
    metadataHead({
      title: "Notice board",
      description: "Reach, reads and controls for every notice.",
      robots: { index: false },
    }),
  notFoundComponent: NotFound,
  component: Page,
});
