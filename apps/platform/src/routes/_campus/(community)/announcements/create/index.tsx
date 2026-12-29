import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(campus)/(community)/announcements/create/page";
import { metadata } from "~/features/(campus)/(community)/announcements/create/page.meta";
import ErrorView from "~/features/(campus)/(community)/announcements/error";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute(
  "/_campus/(community)/announcements/create/"
)({
  head: () => metadataHead(metadata),
  errorComponent: ErrorView,
  component: Page,
});
