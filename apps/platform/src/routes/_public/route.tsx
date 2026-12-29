import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppLoading } from "@/components/site/app-loading";
import Layout from "~/features/(public)/layout";

export const Route = createFileRoute("/_public")({
  pendingComponent: AppLoading,
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}
