import { createFileRoute, Outlet } from "@tanstack/react-router";
import Layout from "~/features/auth/layout";
import { AuthPending } from "~/features/auth/loading";

export const Route = createFileRoute("/auth")({
  pendingComponent: AuthPending,
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}
