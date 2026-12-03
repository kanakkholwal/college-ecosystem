import { createFileRoute } from "@tanstack/react-router";
import Page, { homeRedirect } from "~/features/(marketing)/page";
import { redirectTo } from "~/lib/router";
import { sessionQuery } from "~/lib/session";

export const Route = createFileRoute("/_marketing/")({
  beforeLoad: async ({ context }) => {
    const target = homeRedirect(
      await context.queryClient.ensureQueryData(sessionQuery)
    );
    if (target) throw redirectTo(target);
  },

  component: Page,
});
