import { createFileRoute } from "@tanstack/react-router";
import { AuthFormPending } from "~/features/auth/loading";
import Page from "~/features/auth/reset-password/page";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/auth/reset-password/")({
  head: () =>
    metadataHead({
      title: "Choose a new password",
      robots: { index: false, follow: false },
    }),
  pendingComponent: AuthFormPending,
  component: Page,
});
