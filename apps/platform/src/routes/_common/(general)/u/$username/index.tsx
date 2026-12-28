import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page, {
  resolveProfileHandle,
} from "~/features/(common)/(general)/u/[username]/page";
import { generateMetadata } from "~/features/(common)/(general)/u/[username]/page.meta";
import { redirectTo } from "~/lib/router";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(general)/u/[username]/loading";
import ErrorView from "~/features/(common)/(general)/u/[username]/error";
import NotFound from "~/features/(common)/(general)/u/[username]/not-found";

export const Route = createFileRoute("/_common/(general)/u/$username/")({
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
