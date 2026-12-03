import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page, {
  metadata,
} from "~/features/(common)/(academics)/academic-calendar/page";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_common/(academics)/academic-calendar/")(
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
