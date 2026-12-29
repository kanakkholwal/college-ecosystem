import { notFound } from "@tanstack/react-router";
import { ChevronRight, Newspaper } from "lucide-react";
import AdUnit from "@/components/common/adsense";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TableOfContents } from "@/components/ui/table-of-contents";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import { appConfig } from "~/project.config";
import { articleProse, formatArticleDate } from "../shared";
import { ArticleMetaActions, ArticleShare } from "./article-actions";
import { loadArticle, type Props } from "./page.meta";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

export default function ArticlePage({ params }: Props) {
  const article = useServerData(["articles/[slug]", params.slug], () =>
    loadArticle(params.slug)
  );
  if (!article) throw notFound();
  const url = new URL(`/articles/${article.slug}`, appConfig.url).toString();

  return (
    // Container queries: the rails appear when this column is wide, wherever the page is rendered.
    <div className="@container/article mx-auto w-full max-w-7xl px-4 pt-6 pb-16">
      <div className="grid grid-cols-1 gap-10 @5xl/article:grid-cols-[minmax(0,1fr)_14rem] @6xl/article:grid-cols-[9rem_minmax(0,1fr)_14rem]">
        <aside className="hidden @6xl/article:block">
          <div className="sticky top-24">
            <ArticleShare url={url} title={article.title} />
          </div>
        </aside>

        <article aria-labelledby="article-title" className="min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-body"
          >
            <Link
              href="/articles"
              className="inline-flex items-center gap-1.5 font-medium text-foreground hover:underline hover:underline-offset-4"
            >
              <Newspaper className="size-4" aria-hidden="true" />
              Articles
            </Link>
            {article.tags.length > 0 && (
              <ChevronRight
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            {article.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-muted px-3 py-1 text-caption text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </nav>

          <header className="mt-10 flex flex-col gap-5">
            {article.publishedAt && (
              <time
                dateTime={article.publishedAt}
                className="text-caption font-medium uppercase tracking-wide text-muted-foreground"
              >
                {formatArticleDate(article.publishedAt)}
              </time>
            )}
            <h1
              id="article-title"
              className="text-heading-lg font-semibold tracking-tight text-balance text-foreground @3xl/article:text-display"
            >
              {article.title}
            </h1>
            <p className="max-w-prose text-body-lg text-muted-foreground text-pretty">
              {article.description}
            </p>
            <div className="flex items-center gap-3">
              <Avatar className="size-9">
                {article.authorImage && (
                  <AvatarImage src={article.authorImage} alt="" />
                )}
                <AvatarFallback>{initials(article.authorName)}</AvatarFallback>
              </Avatar>
              <span className="text-body font-medium text-foreground">
                {article.authorName}
              </span>
            </div>
            <ArticleMetaActions
              url={url}
              markdown={article.markdown}
              readingMinutes={article.readingMinutes}
            />
          </header>

          {article.coverImage && (
            <img
              src={article.coverImage}
              alt=""
              className="mt-10 aspect-[16/9] w-full rounded-2xl bg-muted object-cover"
              loading="eager"
              decoding="async"
            />
          )}

          <div
            className={`${articleProse} mt-10 max-w-3xl`}
            // Rendered by docvia on the server: raw HTML escaped, unsafe URLs dropped.
            // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitised renderer output
            dangerouslySetInnerHTML={{ __html: article.html }}
          />

          <div className="mt-12 @6xl/article:hidden">
            <ArticleShare url={url} title={article.title} />
          </div>
          <AdUnit adSlot="display-horizontal" key="article-ad" />
        </article>

        {article.headings.length > 0 && (
          <aside className="hidden @5xl/article:block">
            <div className="sticky top-24 flex flex-col gap-3">
              <p className="text-caption font-medium uppercase tracking-wide text-muted-foreground">
                On this page
              </p>
              <TableOfContents
                size="sm"
                scrollOffset={80}
                items={article.headings.map((heading) => ({
                  id: heading.id,
                  label: heading.text,
                  depth: heading.level,
                }))}
              />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
