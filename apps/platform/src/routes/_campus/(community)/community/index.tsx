import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import ErrorView from "~/features/(campus)/(community)/community/error";
import Pending from "~/features/(campus)/(community)/community/loading";
import Page from "~/features/(campus)/(community)/community/page";
import { metadata } from "~/features/(campus)/(community)/community/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/(community)/community/")({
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
