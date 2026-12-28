import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/unauthorized/page";
import { metadata } from "~/features/unauthorized/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/unauthorized/")({
  head: () => metadataHead(metadata),
  component: Page,
});
