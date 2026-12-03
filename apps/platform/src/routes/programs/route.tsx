import { createFileRoute, Outlet } from "@tanstack/react-router";
import Layout from "~/features/programs/layout";

export const Route = createFileRoute("/programs")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}
