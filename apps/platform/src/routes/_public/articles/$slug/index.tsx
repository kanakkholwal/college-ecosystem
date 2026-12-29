import { createFileRoute } from "@tanstack/react-router";
import { ArticlePending } from "@/components/site/page-skeleton";
import NotFound from "~/features/(public)/articles/[slug]/not-found";
import Page from "~/features/(public)/articles/[slug]/page";
import {
  articleJsonLd,
  generateMetadata,
} from "~/features/(public)/articles/[slug]/page.meta";
import { metadataHead } from "~/lib/seo";

export const Route = createFileRoute("/_public/articles/$slug/")({
  loader: ({ params }) => generateMetadata({ params }),
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { article, ...metadata } = loaderData;
    return {
      ...metadataHead(metadata),
      scripts: article
        ? [{ type: "application/ld+json", children: articleJsonLd(article) }]
        : [],
    };
  },
  notFoundComponent: NotFound,
  pendingComponent: ArticlePending,
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return <Page params={params} />;
}
