import { createFileRoute } from "@tanstack/react-router";
import Page, { metadata } from "~/features/(marketing)/contact/page";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_marketing/contact/")({
  head: () => metadataHead(metadata),
  component: Page,
});
