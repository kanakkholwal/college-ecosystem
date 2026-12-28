import type { ComponentProps } from "react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import Layout from "~/features/[moderator]/(hostel)/h/[slug]/layout";
import Pending from "~/features/[moderator]/(hostel)/h/[slug]/layout-loading";

export const Route = createFileRoute("/$moderator/(hostel)/h/$slug")({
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
