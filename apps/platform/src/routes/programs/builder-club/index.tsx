import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/programs/builder-club/page";

export const Route = createFileRoute("/programs/builder-club/")({
  component: Page,
});
