import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import ErrorView from "~/features/(campus)/u/[username]/error";
import Pending from "~/features/(campus)/u/[username]/loading";
import NotFound from "~/features/(campus)/u/[username]/not-found";
import Page, {
  resolveProfileHandle,
} from "~/features/(campus)/u/[username]/page";
import { generateMetadata } from "~/features/(campus)/u/[username]/page.meta";
import { redirectTo } from "~/lib/router";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/u/$username/")({
  loader: async ({ params }) => {
    const resolved = await resolveProfileHandle(params.username);
    if (resolved && resolved.handle !== resolved.username) {
      throw redirectTo(`/u/${resolved.username}`);
    }
    return generateMetadata({ params });
  },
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
