import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(admin)/result/scraping/page";
import { metadata } from "~/features/[moderator]/(admin)/result/scraping/page.meta";
import { metadataHead } from "~/lib/seo";
import NotFound from "~/features/[moderator]/not-found";
import Pending from "~/features/[moderator]/(admin)/result/scraping/loading";

export const Route = createFileRoute("/$moderator/_admin/result/scraping/")({
  head: () => metadataHead(metadata),
  notFoundComponent: NotFound,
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
