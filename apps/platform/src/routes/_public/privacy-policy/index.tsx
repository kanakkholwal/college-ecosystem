import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(public)/privacy-policy/page";
import { metadata } from "~/features/(public)/privacy-policy/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_public/privacy-policy/")({
  head: () => metadataHead(metadata),
  component: Page,
});
