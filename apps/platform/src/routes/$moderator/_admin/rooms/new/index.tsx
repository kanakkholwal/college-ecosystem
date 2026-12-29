import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(admin)/rooms/new/page";
import { metadata } from "~/features/[moderator]/(admin)/rooms/new/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_admin/rooms/new/")({
  head: () => metadataHead(metadata),
  notFoundComponent: NotFound,
  component: Page,
});
