import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(public)/terms/page";
import { metadata } from "~/features/(public)/terms/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_public/terms/")({
  head: () => metadataHead(metadata),
  component: Page,
});
