import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import ErrorView from "~/features/(campus)/(academics)/schedules/[...slug]/error";
import Pending from "~/features/(campus)/(academics)/schedules/[...slug]/loading";
import NotFound from "~/features/(campus)/(academics)/schedules/[...slug]/not-found";
import Page from "~/features/(campus)/(academics)/schedules/[...slug]/page";
import { generateMetadata } from "~/features/(campus)/(academics)/schedules/[...slug]/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/(academics)/schedules/$")({
  loader: ({ params }) =>
    generateMetadata({ params: withSlug(params) } as never),
  head: ({ loaderData }) => metadataHead(loaderData ?? {}),
  pendingComponent: Pending,
  errorComponent: ErrorView,
  notFoundComponent: NotFound,
  component: RouteComponent,
});

function RouteComponent() {
  const params = withSlug(Route.useParams());
  const searchParams = Route.useSearch();
  return (
    <Page
      {...({ params, searchParams } as unknown as ComponentProps<typeof Page>)}
    />
  );
}

/** Next handed `[...slug]` pages an array; TanStack has one `_splat` string. */
function withSlug<T extends { _splat?: string }>(params: T) {
  return { ...params, slug: (params._splat ?? "").split("/").filter(Boolean) };
}
