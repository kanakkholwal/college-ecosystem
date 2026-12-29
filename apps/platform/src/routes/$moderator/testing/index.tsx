import { createFileRoute } from "@tanstack/react-router";
import NotFound from "~/features/[moderator]/not-found";
import Page from "~/features/[moderator]/testing/page";

export const Route = createFileRoute("/$moderator/testing/")({
  notFoundComponent: NotFound,
  component: Page,
});
