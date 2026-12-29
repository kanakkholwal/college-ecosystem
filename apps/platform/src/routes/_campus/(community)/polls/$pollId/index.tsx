import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Pending from "~/features/(campus)/(community)/polls/[pollId]/loading";
import NotFound from "~/features/(campus)/(community)/polls/[pollId]/not-found";
import Page from "~/features/(campus)/(community)/polls/[pollId]/page";
import { generateMetadata } from "~/features/(campus)/(community)/polls/[pollId]/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/(community)/polls/$pollId/")({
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
