import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Pending from "~/features/[moderator]/(admin)/users/new/loading";
import Page from "~/features/[moderator]/(admin)/users/new/page";
import { metadata } from "~/features/[moderator]/(admin)/users/new/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_admin/users/new/")({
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
