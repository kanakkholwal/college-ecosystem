import { createFileRoute } from "@tanstack/react-router";
import { signInHref } from "@/components/application/poll/utils";
import Pending from "~/features/(campus)/(community)/polls/create/loading";
import Page from "~/features/(campus)/(community)/polls/create/page";
import { metadata } from "~/features/(campus)/(community)/polls/create/page.meta";
import { metadataHead } from "~/lib/seo";
import { requireSession } from "~/lib/session";

export const Route = createFileRoute("/_campus/(community)/polls/create/")({
  beforeLoad: ({ context, location }) =>
    requireSession(context.queryClient, signInHref(location.href)),
  head: () => metadataHead(metadata),
  pendingComponent: Pending,
  component: Page,
});
