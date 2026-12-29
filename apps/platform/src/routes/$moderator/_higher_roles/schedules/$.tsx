import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Pending from "~/features/[moderator]/(higher_roles)/schedules/[...slug]/loading";
import Page from "~/features/[moderator]/(higher_roles)/schedules/[...slug]/page";
import { generateMetadata } from "~/features/[moderator]/(higher_roles)/schedules/[...slug]/page.meta";
import NotFound from "~/features/[moderator]/not-found";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/$moderator/_higher_roles/schedules/$")({
  loader: ({ params }) =>
    generateMetadata({ params: withSlug(params) } as never),
  head: ({ loaderData }) => metadataHead(loaderData ?? {}),
  notFoundComponent: NotFound,
  pendingComponent: Pending,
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
