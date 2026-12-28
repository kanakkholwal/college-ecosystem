import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(common)/(community)/announcements/page";
import { metadata } from "~/features/(common)/(community)/announcements/page.meta";
import { metadataHead } from "~/lib/seo";
import ErrorView from "~/features/(common)/(community)/announcements/error";

export const Route = createFileRoute("/_common/(community)/announcements/")({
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
