import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page, { metadata } from "~/features/(common)/(academics)/schedules/page";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(academics)/schedules/loading";

export const Route = createFileRoute("/_common/(academics)/schedules/")({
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
