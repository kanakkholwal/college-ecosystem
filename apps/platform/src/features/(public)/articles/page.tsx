import { BlogGrid, type BlogPost } from "@/components/blocks/blog-grid";
import { RailRow } from "@/components/site/rail";
import { CtaPanel, PageHero } from "@/components/site/sections";
import { ButtonLink } from "@/components/utils/link";
import { type ArticleCard, listPublishedArticles } from "~/actions/articles";
import { useServerData } from "~/lib/query";
import { useRouter } from "~/lib/router";

const GENERAL = "General";

// BlogGrid wants a plain YYYY-MM-DD; the day is taken in IST, like the article page's date.
const dayInIndia = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// The first tag doubles as the card's category, so the filter row follows how articles are tagged.
const toPost = (article: ArticleCard): BlogPost => ({
  id: article.id,
  title: article.title,
  excerpt: article.description,
  category: article.tags[0] ?? GENERAL,
  date: dayInIndia(article.publishedAt ?? article.updatedAt),
  readTime: article.readingMinutes,
  author: {
    name: article.authorName,
    avatar: article.authorImage ?? undefined,
  },
  image: article.coverImage ? { src: article.coverImage, alt: "" } : undefined,
});

export default function ArticlesPage() {
  const articles = useServerData(["articles"], () => listPublishedArticles());
  const slugs = new Map(articles.map((a) => [a.id, a.slug]));
  const { push } = useRouter();
  const routeArticleClick = (event: React.MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      'a[href^="/articles/"]'
    );
    if (!link) return;
    event.preventDefault();
    push(link.getAttribute("href") ?? "/articles");
  };

  return (
    <>
      <RailRow label="Introduction">
        <PageHero
          title="Articles"
          lede="Guides and updates for NIT Hamirpur students: results, academics, hostel life and the tools on this platform."
        />
      </RailRow>

      <RailRow label="All articles">
        {articles.length === 0 ? (
          <p className="rounded-3xl bg-card px-6 py-16 text-center text-body text-muted-foreground">
            No articles yet. Check back soon.
          </p>
        ) : (
          // The grid's cards are plain anchors; route same-tab clicks through the router so the
          // article loads client-side (skeleton, view transition) instead of a full page reload.
          // biome-ignore lint/a11y/noStaticElementInteractions: delegates clicks of the links inside
          // biome-ignore lint/a11y/useKeyWithClickEvents: Enter on a link fires click, handled here
          <div onClick={routeArticleClick}>
            {/* The page hero is the heading, so the grid's own header and wrap are dropped. */}
            <BlogGrid
              className="bg-transparent [&>div]:max-w-none [&>div]:p-0 [&>div>header]:sr-only"
              posts={articles.map(toPost)}
              title="Articles"
              locale="en-IN"
              pageSize={9}
              getHref={(post) => `/articles/${slugs.get(post.id) ?? ""}`}
            />
          </div>
        )}
      </RailRow>

      <RailRow label="Next steps">
        <CtaPanel
          title="Find your semester result"
          body="Search any roll number or name across every branch and batch, with ranks and CGPI trends."
          actions={
            <>
              <ButtonLink
                size="lg"
                className="w-full @xl/cta:w-auto"
                href="/results"
              >
                Search results
              </ButtonLink>
              <ButtonLink
                size="lg"
                variant="outline"
                className="w-full @xl/cta:w-auto"
                href="/benefits"
              >
                Student benefits
              </ButtonLink>
            </>
          }
        />
      </RailRow>
    </>
  );
}
