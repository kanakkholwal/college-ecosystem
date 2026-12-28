import { createFileRoute } from "@tanstack/react-router";
import { AuthFormPending } from "~/features/auth/loading";
import Page from "~/features/auth/verify-mail/page";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/auth/verify-mail/")({
  head: () =>
    metadataHead({
      title: "Verify your email",
      robots: { index: false, follow: false },
    }),
  pendingComponent: AuthFormPending,
  component: Page,
});
