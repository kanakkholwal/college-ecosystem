import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Pending from "~/features/(campus)/(community)/community/posts/[postId]/loading";
import NotFound from "~/features/(campus)/(community)/community/posts/[postId]/not-found";
import Page from "~/features/(campus)/(community)/community/posts/[postId]/page";
import { generateMetadata } from "~/features/(campus)/(community)/community/posts/[postId]/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute(
  "/_campus/(community)/community/posts/$postId/"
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
