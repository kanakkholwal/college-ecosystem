import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { signInHref } from "@/components/application/community/utils";
import Page from "~/features/(campus)/(community)/community/(post)/create/page";
import { metadata } from "~/features/(campus)/(community)/community/(post)/create/page.meta";
import Pending from "~/features/(campus)/(community)/community/(post)/loading";
import { metadataHead } from "~/lib/seo";
import { requireSession } from "~/lib/session";

export const Route = createFileRoute(
  "/_campus/(community)/community/(post)/create/"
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
