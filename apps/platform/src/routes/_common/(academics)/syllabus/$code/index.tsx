import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/(common)/(academics)/syllabus/[code]/page";
import { generateMetadata } from "~/features/(common)/(academics)/syllabus/[code]/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(academics)/syllabus/[code]/loading";
import ErrorView from "~/features/(common)/(academics)/syllabus/[code]/error";
import NotFound from "~/features/(common)/(academics)/syllabus/[code]/not-found";

export const Route = createFileRoute("/_common/(academics)/syllabus/$code/")({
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
