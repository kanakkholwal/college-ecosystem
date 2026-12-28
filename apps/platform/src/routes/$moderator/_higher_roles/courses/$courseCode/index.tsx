import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(higher_roles)/courses/[courseCode]/page";
import { generateMetadata } from "~/features/[moderator]/(higher_roles)/courses/[courseCode]/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/[moderator]/(higher_roles)/courses/[courseCode]/loading";
import NotFound from "~/features/[moderator]/not-found";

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
