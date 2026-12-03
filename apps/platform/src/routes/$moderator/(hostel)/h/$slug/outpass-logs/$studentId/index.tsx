import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(hostel)/h/[slug]/outpass-logs/[studentId]/page";
import NotFound from "~/features/[moderator]/not-found";

export const Route = createFileRoute(
  "/$moderator/(hostel)/h/$slug/outpass-logs/$studentId/"
)({
  notFoundComponent: NotFound,
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  const searchParams = Route.useSearch();
  return (
    <Page
      {...({ params, searchParams } as unknown as ComponentProps<typeof Page>)}
    />
  );
}
