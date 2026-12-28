import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(marketing)/terms/page";
import { metadata } from "~/features/(marketing)/terms/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_marketing/terms/")({
  head: () => metadataHead(metadata),
  component: Page,
});
