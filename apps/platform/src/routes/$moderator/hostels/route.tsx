import { createFileRoute, Outlet } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import Layout from "~/features/[moderator]/hostels/layout";
import Pending from "~/features/[moderator]/hostels/loading";

export const Route = createFileRoute("/$moderator/hostels")({
  pendingComponent: Pending,
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return (
    <Layout {...({ params } as unknown as ComponentProps<typeof Layout>)}>
      <Outlet />
    </Layout>
  );
}
