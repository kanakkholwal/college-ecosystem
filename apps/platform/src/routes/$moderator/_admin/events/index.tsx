import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(admin)/events/page";
import { metadata } from "~/features/[moderator]/(admin)/events/page.meta";
import { metadataHead } from "~/lib/seo";
import NotFound from "~/features/[moderator]/not-found";

export const Route = createFileRoute("/$moderator/_admin/events/")({
  head: () => metadataHead(metadata),
  notFoundComponent: NotFound,
  component: Page,
});
