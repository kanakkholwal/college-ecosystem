import { createFileRoute, Outlet } from "@tanstack/react-router";
import Layout from "~/features/(common)/(community)/community/layout";
import { metadata } from "~/features/(common)/(community)/community/layout.meta";
import { metadataHead } from "~/lib/seo";
import ErrorView from "~/features/(common)/(community)/community/error";

export const Route = createFileRoute("/_common/(community)/community")({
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
