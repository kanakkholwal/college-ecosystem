import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/auth/forgot-password/page";

export const Route = createFileRoute("/auth/forgot-password/")({
  component: Page,
});
