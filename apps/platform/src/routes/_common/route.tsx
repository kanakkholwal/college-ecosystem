import { createFileRoute, Outlet } from "@tanstack/react-router";
import Layout from "~/features/(common)/layout";
import ErrorView from "~/features/(common)/error";

export const Route = createFileRoute("/_common")({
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
