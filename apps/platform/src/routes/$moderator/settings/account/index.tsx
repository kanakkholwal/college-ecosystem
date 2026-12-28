import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/settings/account/page";
import { metadata } from "~/features/[moderator]/settings/account/page.meta";
import { metadataHead } from "~/lib/seo";
import NotFound from "~/features/[moderator]/not-found";

export const Route = createFileRoute("/$moderator/settings/account/")({
  head: () => metadataHead(metadata),
  notFoundComponent: NotFound,
  component: Page,
});
