import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(common)/(community)/polls/[pollId]/page";
import { generateMetadata } from "~/features/(common)/(community)/polls/[pollId]/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(community)/polls/[pollId]/loading";
import NotFound from "~/features/(common)/(community)/polls/[pollId]/not-found";

export const Route = createFileRoute("/_common/(community)/polls/$pollId/")({
  loader: ({ params }) => generateMetadata({ params } as never),
  head: ({ loaderData }) => metadataHead(loaderData ?? {}),
  pendingComponent: Pending,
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
