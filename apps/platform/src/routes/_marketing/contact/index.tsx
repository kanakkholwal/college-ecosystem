import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(marketing)/contact/page";
import { metadata } from "~/features/(marketing)/contact/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_marketing/contact/")({
  head: () => metadataHead(metadata),
  component: Page,
});
