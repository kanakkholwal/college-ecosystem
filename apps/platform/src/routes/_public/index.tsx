import { createFileRoute } from "@tanstack/react-router";
import Page, { homeRedirect } from "~/features/(public)/page";
import { redirectTo } from "~/lib/router";
import { sessionQuery } from "~/lib/session";

export const Route = createFileRoute("/_public/")({
  beforeLoad: async ({ context }) => {
    const target = homeRedirect(
      await context.queryClient.ensureQueryData(sessionQuery)
    );
    if (target) throw redirectTo(target);
  },

  component: Page,
});
