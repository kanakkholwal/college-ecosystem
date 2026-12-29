import { createFileRoute } from "@tanstack/react-router";
import NotFound from "~/features/[moderator]/not-found";
import Page from "~/features/[moderator]/settings/notifications/page";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/settings/notifications/")({
  head: () =>
    metadataHead({
      title: "Notifications",
      description: "Choose which alerts this browser shows.",
      robots: { index: false },
    }),
  notFoundComponent: NotFound,
  component: Page,
});
