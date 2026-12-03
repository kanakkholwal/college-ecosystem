import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/testing/page";
import NotFound from "~/features/[moderator]/not-found";

export const Route = createFileRoute("/$moderator/testing/")({
  notFoundComponent: NotFound,
  component: Page,
});
