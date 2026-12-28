import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(marketing)/about/page";
import { metadata } from "~/features/(marketing)/about/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_marketing/about/")({
  head: () => metadataHead(metadata),
  component: Page,
});
