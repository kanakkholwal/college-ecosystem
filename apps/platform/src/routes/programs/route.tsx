import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppLoading } from "@/components/site/app-loading";
import Layout from "~/features/programs/layout";

export const Route = createFileRoute("/programs")({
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
