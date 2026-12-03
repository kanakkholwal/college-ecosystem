import { createFileRoute, Outlet } from "@tanstack/react-router";
import Layout from "~/features/(marketing)/layout";

export const Route = createFileRoute("/_marketing")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}
