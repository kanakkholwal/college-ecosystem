import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { signInHref } from "@/components/application/community/utils";
import { requireSession } from "~/lib/session";
import Page from "~/features/(common)/(community)/community/(post)/create/page";
import { metadata } from "~/features/(common)/(community)/community/(post)/create/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(community)/community/(post)/loading";

export const Route = createFileRoute(
  "/_common/(community)/community/(post)/create/"
)({
  beforeLoad: ({ context, location }) =>
    requireSession(context.queryClient, signInHref(location.href)),
  head: () => metadataHead(metadata),
  pendingComponent: Pending,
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
