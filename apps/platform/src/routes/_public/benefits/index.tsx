import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(public)/benefits/page";
import { metadata } from "~/features/(public)/benefits/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_public/benefits/")({
  head: () => metadataHead(metadata),
  component: Page,
});
