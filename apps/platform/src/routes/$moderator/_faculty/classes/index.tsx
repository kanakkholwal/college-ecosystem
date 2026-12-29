import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Page from "~/features/[moderator]/(faculty)/classes/page";
import { metadata } from "~/features/[moderator]/(faculty)/classes/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_faculty/classes/")({
  head: () => metadataHead(metadata),
  notFoundComponent: NotFound,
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
