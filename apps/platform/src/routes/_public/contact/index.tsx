import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(public)/contact/page";
import { metadata } from "~/features/(public)/contact/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_public/contact/")({
  head: () => metadataHead(metadata),
  component: Page,
});
