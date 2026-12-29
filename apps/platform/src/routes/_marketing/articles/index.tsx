import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(marketing)/articles/page";
import { metadata } from "~/features/(marketing)/articles/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_marketing/articles/")({
  head: () => metadataHead(metadata),
  component: Page,
});
