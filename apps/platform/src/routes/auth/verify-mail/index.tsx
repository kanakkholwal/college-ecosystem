import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/auth/verify-mail/page";

export const Route = createFileRoute("/auth/verify-mail/")({
  component: Page,
});
