import { createFileRoute } from "@tanstack/react-router";
import Page, { metadata } from "~/features/(marketing)/terms/page";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_marketing/terms/")({
  head: () => metadataHead(metadata),
  component: Page,
});
