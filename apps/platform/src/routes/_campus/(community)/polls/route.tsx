import { createFileRoute, Outlet } from "@tanstack/react-router";
import ErrorView from "~/features/(campus)/(community)/polls/error";
import Layout from "~/features/(campus)/(community)/polls/layout";
import { metadata } from "~/features/(campus)/(community)/polls/layout.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/(community)/polls")({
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
