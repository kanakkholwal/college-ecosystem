import { createFileRoute } from "@tanstack/react-router";
import Page, { metadata } from "~/features/(marketing)/about/page";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_marketing/about/")({
  head: () => metadataHead(metadata),
  component: Page,
});
