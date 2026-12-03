import { createFileRoute } from "@tanstack/react-router";
import Page from "~/features/[moderator]/(hostel)/h/[slug]/allotment-by-excel/page";
import NotFound from "~/features/[moderator]/not-found";

export const Route = createFileRoute(
  "/$moderator/(hostel)/h/$slug/allotment-by-excel/"
)({
  notFoundComponent: NotFound,
  component: Page,
});
