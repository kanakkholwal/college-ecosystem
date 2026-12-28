import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(marketing)/privacy-policy/page";
import { metadata } from "~/features/(marketing)/privacy-policy/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_marketing/privacy-policy/")({
  head: () => metadataHead(metadata),
  component: Page,
});
