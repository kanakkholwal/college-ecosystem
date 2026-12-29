import { createFileRoute } from "@tanstack/react-router";
import NotFound from "~/features/[moderator]/not-found";
import Page from "~/features/[moderator]/settings/appearance/page";
import { metadata } from "~/features/[moderator]/settings/appearance/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/settings/appearance/")({
  head: () => metadataHead(metadata),
  notFoundComponent: NotFound,
  component: Page,
});
