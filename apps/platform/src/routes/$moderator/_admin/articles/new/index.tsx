import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(admin)/articles/new/page";
import { metadata } from "~/features/[moderator]/(admin)/articles/new/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_admin/articles/new/")({
  head: () => metadataHead(metadata),
  notFoundComponent: NotFound,
  component: Page,
});
