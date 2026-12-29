import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import ErrorView from "~/features/(campus)/(academics)/results/[rollNo]/error";
import Pending from "~/features/(campus)/(academics)/results/[rollNo]/loading";
import NotFound from "~/features/(campus)/(academics)/results/[rollNo]/not-found";
import Page from "~/features/(campus)/(academics)/results/[rollNo]/page";
import { generateMetadata } from "~/features/(campus)/(academics)/results/[rollNo]/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/(academics)/results/$rollNo/")({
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
