import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Page from "~/features/(campus)/(academics)/academic-calendar/page";
import { metadata } from "~/features/(campus)/(academics)/academic-calendar/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/(academics)/academic-calendar/")(
  {
    head: () => metadataHead(metadata),
    component: RouteComponent,
  }
);

function RouteComponent() {
  const params = Route.useParams();
  const searchParams = Route.useSearch();
  return (
    <Page
      {...({ params, searchParams } as unknown as ComponentProps<typeof Page>)}
    />
  );
}
