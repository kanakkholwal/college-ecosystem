import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import ErrorView from "~/features/(campus)/(community)/announcements/error";
import Page from "~/features/(campus)/(community)/announcements/page";
import { metadata } from "~/features/(campus)/(community)/announcements/page.meta";
import { metadataHead } from "~/lib/seo";
import { requireSession } from "~/lib/session";

export const Route = createFileRoute("/_campus/(community)/announcements/")({
  beforeLoad: async ({ context, location }) => {
    await requireSession(
      context.queryClient,
      `/auth/sign-in?next=${encodeURIComponent(location.href)}`
    );
  },
  head: () => metadataHead(metadata),
  errorComponent: ErrorView,
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  const searchParams = Route.useSearch();
  return (
    <Page
      {...({ params, searchParams } as unknown as ComponentProps<typeof Page>)}
    />
  );
}
