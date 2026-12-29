import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(campus)/(community)/announcements/create/page";
import { metadata } from "~/features/(campus)/(community)/announcements/create/page.meta";
import ErrorView from "~/features/(campus)/(community)/announcements/error";
import { metadataHead } from "~/lib/seo";
import { requireSession } from "~/lib/session";

export const Route = createFileRoute(
  "/_campus/(community)/announcements/create/"
)({
  beforeLoad: async ({ context, location }) => {
    await requireSession(
      context.queryClient,
      `/auth/sign-in?next=${encodeURIComponent(location.href)}`
    );
  },
  head: () => metadataHead(metadata),
  errorComponent: ErrorView,
  component: Page,
});
