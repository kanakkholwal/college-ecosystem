import type { ComponentProps } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/auth/error/page";
import { metadata } from "~/features/auth/error/page.meta";
import { AuthFormPending } from "~/features/auth/loading";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/auth/error/")({
  head: () => metadataHead(metadata),
  pendingComponent: AuthFormPending,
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
