import { createFileRoute } from "@tanstack/react-router";
import Page, { metadata } from "~/features/(common)/(general)/benefits/page";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_common/(general)/benefits/")({
  head: () => metadataHead(metadata),
  component: Page,
});
