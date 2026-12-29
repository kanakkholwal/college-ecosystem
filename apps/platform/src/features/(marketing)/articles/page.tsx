import { BlogGrid, type BlogPost } from "@/components/blocks/blog-grid";
import { type ArticleCard, listPublishedArticles } from "~/actions/articles";
import { useServerData } from "~/lib/query";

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

  if (articles.length === 0) {
    return (
      <div className="mx-auto w-full max-w-280 px-4 py-16">
        <h1 className="text-heading-lg font-semibold tracking-tight text-foreground md:text-display">
          Articles
        </h1>
        <p className="mt-8 rounded-2xl bg-muted px-6 py-10 text-center text-body text-muted-foreground">
          No articles yet. Check back soon.
        </p>
      </div>
    );
  }

  return (
    <BlogGrid
      posts={articles.map(toPost)}
      title="Articles"
      description="Guides and updates for NIT Hamirpur students: results, academics, hostel life and the tools on this platform."
      locale="en-IN"
      pageSize={9}
      getHref={(post) => `/articles/${slugs.get(post.id) ?? ""}`}
    />
  );
}
