import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(common)/(community)/announcements/create/page";
import { metadata } from "~/features/(common)/(community)/announcements/create/page.meta";
import { metadataHead } from "~/lib/seo";
import ErrorView from "~/features/(common)/(community)/announcements/error";

export const Route = createFileRoute(
  "/_common/(community)/announcements/create/"
)({
  head: () => metadataHead(metadata),
  errorComponent: ErrorView,
  component: Page,
});
