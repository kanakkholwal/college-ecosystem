import { createFileRoute, Outlet } from "@tanstack/react-router";
import ErrorView from "~/features/(campus)/(community)/community/error";
import Layout from "~/features/(campus)/(community)/community/layout";
import { metadata } from "~/features/(campus)/(community)/community/layout.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_campus/(community)/community")({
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
