import { createFileRoute } from "@tanstack/react-router";
import Page, { metadata } from "~/features/unauthorized/page";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/unauthorized/")({
  head: () => metadataHead(metadata),
  component: Page,
});
