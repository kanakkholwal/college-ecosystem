import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(admin)/spaces/page";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_admin/spaces/")({
  head: () =>
    metadataHead({
      title: "Spaces",
      description: "Manage spaces and bans.",
      robots: { index: false },
    }),
  notFoundComponent: NotFound,
  component: Page,
});
