import { createFileRoute } from "@tanstack/react-router";
import { signInHref } from "@/components/application/poll/utils";
import { requireSession } from "~/lib/session";
import Page from "~/features/(common)/(community)/polls/create/page";
import { metadata } from "~/features/(common)/(community)/polls/create/page.meta";
import { metadataHead } from "~/lib/seo";
import Pending from "~/features/(common)/(community)/polls/create/loading";

export const Route = createFileRoute("/_common/(community)/polls/create/")({
  beforeLoad: ({ context, location }) =>
    requireSession(context.queryClient, signInHref(location.href)),
  head: () => metadataHead(metadata),
  pendingComponent: Pending,
  component: Page,
});
