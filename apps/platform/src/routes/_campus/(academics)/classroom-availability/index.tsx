import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Page from "~/features/(campus)/(academics)/classroom-availability/page";
import { metadata } from "~/features/(campus)/(academics)/classroom-availability/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute(
  "/_campus/(academics)/classroom-availability/"
)({
  head: () => metadataHead(metadata),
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
