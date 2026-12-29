import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import ErrorView from "~/features/(campus)/(academics)/syllabus/[code]/error";
import Pending from "~/features/(campus)/(academics)/syllabus/[code]/loading";
import NotFound from "~/features/(campus)/(academics)/syllabus/[code]/not-found";
import Page from "~/features/(campus)/(academics)/syllabus/[code]/page";
import { generateMetadata } from "~/features/(campus)/(academics)/syllabus/[code]/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/(academics)/syllabus/$code/")({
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
