import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(public)/articles/page";
import { metadata } from "~/features/(public)/articles/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_public/articles/")({
  head: () => metadataHead(metadata),
  component: Page,
});
