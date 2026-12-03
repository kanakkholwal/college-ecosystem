import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/programs/builder-club/apply-now/page";

export const Route = createFileRoute("/programs/builder-club/apply-now/")({
  component: Page,
});
