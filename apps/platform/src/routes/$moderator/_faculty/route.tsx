import type { ComponentProps } from "react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import Layout from "~/features/[moderator]/(faculty)/layout";

export const Route = createFileRoute("/$moderator/_faculty")({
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
