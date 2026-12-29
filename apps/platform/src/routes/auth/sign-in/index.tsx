import { createFileRoute } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { AuthFormPending } from "~/features/auth/loading";
import Page from "~/features/auth/sign-in/page";
import { metadata } from "~/features/auth/sign-in/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/auth/sign-in/")({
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
