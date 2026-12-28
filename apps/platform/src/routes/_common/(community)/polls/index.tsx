import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(common)/(community)/polls/page";
import { metadata } from "~/features/(common)/(community)/polls/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(community)/polls/loading";
import ErrorView from "~/features/(common)/(community)/polls/error";

export const Route = createFileRoute("/_common/(community)/polls/")({
  head: () => metadataHead(metadata),
  pendingComponent: Pending,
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
