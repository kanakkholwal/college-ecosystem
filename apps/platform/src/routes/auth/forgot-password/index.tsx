import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/auth/forgot-password/page";
import { AuthFormPending } from "~/features/auth/loading";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/auth/forgot-password/")({
  head: () =>
    metadataHead({
      title: "Reset your password",
      robots: { index: false, follow: false },
    }),
  pendingComponent: AuthFormPending,
  component: Page,
});
