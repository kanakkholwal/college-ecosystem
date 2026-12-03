import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/auth/reset-password/page";

export const Route = createFileRoute("/auth/reset-password/")({
  component: Page,
});
