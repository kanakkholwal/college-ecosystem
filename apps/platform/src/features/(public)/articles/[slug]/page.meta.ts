import { cache } from "react";
import { getPublishedArticle, type PublicArticle } from "~/actions/articles";
import type { Metadata } from "~/lib/seo";
import { appConfig } from "~/project.config";

export interface Props {
  params: { slug: string };
}

// Metadata and the page share one read per request.
export const loadArticle = cache((slug: string) => getPublishedArticle(slug));

const articleUrl = (slug: string) =>
  new URL(`/articles/${slug}`, appConfig.url).toString();

export async function generateMetadata({
  params,
}: Props): Promise<Metadata & { article: PublicArticle | null }> {
  const article = await loadArticle(params.slug);
  if (!article) {
    return { title: "Article not found", robots: { index: false }, article };
  }
  return {
    title: article.title,
    description: article.description,
    keywords: article.tags,
    alternates: { canonical: `/articles/${article.slug}` },
    openGraph: {
      title: article.title,
      description: article.description,
      type: "article",
      url: articleUrl(article.slug),
      images: article.coverImage ? [article.coverImage] : undefined,
    },
    article,
  };
}

/** schema.org BlogPosting, so search results can show the article's date and author. */
export function articleJsonLd(article: PublicArticle) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.description,
    image: article.coverImage ? [article.coverImage] : undefined,
    datePublished: article.publishedAt ?? undefined,
    dateModified: article.updatedAt,
    author: { "@type": "Person", name: article.authorName },
    publisher: {
      "@type": "Organization",
      name: appConfig.name,
      logo: { "@type": "ImageObject", url: appConfig.logo },
    },
    mainEntityOfPage: articleUrl(article.slug),
    keywords: article.tags.join(", ") || undefined,
  }).replace(/</g, "\u003c");
}
