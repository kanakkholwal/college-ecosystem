import { createFileRoute, Outlet } from "@tanstack/react-router";
import { metadataHead } from "~/lib/seo";
import { requireSession } from "~/lib/session";

// Any signed-in role reads the board; who sees which notice is decided per notice on the server.
export const Route = createFileRoute("/_campus/(community)/notice-board")({
  beforeLoad: async ({ context, location }) => {
    await requireSession(
      context.queryClient,
      `/auth/sign-in?next=${encodeURIComponent(location.href)}`
    );
  },
  head: () =>
    metadataHead({
      title: "Notice board",
      description: "Notices for your department, year and hostel.",
      robots: { index: false },
    }),
  component: Outlet,
});
