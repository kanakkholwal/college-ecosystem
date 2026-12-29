import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Pending from "~/features/(campus)/(academics)/results/loading";
import Page from "~/features/(campus)/(academics)/results/page";
import { metadata } from "~/features/(campus)/(academics)/results/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/(academics)/results/")({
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
