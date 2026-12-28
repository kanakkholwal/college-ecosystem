import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(common)/(community)/community/posts/[postId]/page";
import { generateMetadata } from "~/features/(common)/(community)/community/posts/[postId]/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(community)/community/posts/[postId]/loading";
import NotFound from "~/features/(common)/(community)/community/posts/[postId]/not-found";

export const Route = createFileRoute(
  "/_common/(community)/community/posts/$postId/"
)({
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
