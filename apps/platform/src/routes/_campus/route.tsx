import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppLoading } from "@/components/site/app-loading";
import ErrorView from "~/features/(campus)/error";
import Layout from "~/features/(campus)/layout";

export const Route = createFileRoute("/_campus")({
  pendingComponent: AppLoading,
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
