import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/design/page";

export const Route = createFileRoute("/design/")({
  component: Page,
});
