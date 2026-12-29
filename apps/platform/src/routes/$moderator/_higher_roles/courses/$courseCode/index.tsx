import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Pending from "~/features/[moderator]/(higher_roles)/courses/[courseCode]/loading";
import Page from "~/features/[moderator]/(higher_roles)/courses/[courseCode]/page";
import { generateMetadata } from "~/features/[moderator]/(higher_roles)/courses/[courseCode]/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute(
  "/$moderator/_higher_roles/courses/$courseCode/"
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
