import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(common)/(academics)/results/[rollNo]/page";
import { generateMetadata } from "~/features/(common)/(academics)/results/[rollNo]/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(academics)/results/[rollNo]/loading";
import ErrorView from "~/features/(common)/(academics)/results/[rollNo]/error";
import NotFound from "~/features/(common)/(academics)/results/[rollNo]/not-found";

export const Route = createFileRoute("/_common/(academics)/results/$rollNo/")({
  loader: ({ params }) => generateMetadata({ params } as never),
  head: ({ loaderData }) => metadataHead(loaderData ?? {}),
  pendingComponent: Pending,
  errorComponent: ErrorView,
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
