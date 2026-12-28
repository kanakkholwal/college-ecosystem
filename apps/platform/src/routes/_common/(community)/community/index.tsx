import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(common)/(community)/community/page";
import { metadata } from "~/features/(common)/(community)/community/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(community)/community/loading";
import ErrorView from "~/features/(common)/(community)/community/error";

export const Route = createFileRoute("/_common/(community)/community/")({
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
