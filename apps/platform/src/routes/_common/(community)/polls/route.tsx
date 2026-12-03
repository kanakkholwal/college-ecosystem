import { createFileRoute, Outlet } from "@tanstack/react-router";
import Layout, { metadata } from "~/features/(common)/(community)/polls/layout";
import { metadataHead } from "~/lib/seo";
import ErrorView from "~/features/(common)/(community)/polls/error";

export const Route = createFileRoute("/_common/(community)/polls")({
  head: () => metadataHead(metadata),
  errorComponent: ErrorView,
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}
