import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(public)/about/page";
import { metadata } from "~/features/(public)/about/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_public/about/")({
  head: () => metadataHead(metadata),
  component: Page,
});
