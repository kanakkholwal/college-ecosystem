import { createFileRoute, Outlet } from "@tanstack/react-router";
import Layout from "~/features/design/layout";

export const Route = createFileRoute("/design")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}
