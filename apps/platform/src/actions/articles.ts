import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, ne } from "drizzle-orm";
import { getCurrentSession, isAdminLike } from "~/auth/guards";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { type ArticleRow, articles, users } from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import {
  type ArticleHeading,
  articleHeadings,
  renderArticle,
} from "~/lib/articles/render";
import {
  type ArticleInput,
  articleInputSchema,
  readingMinutes,
} from "~/lib/articles/schema";
import { invalidateRouter } from "~/lib/router-ref";

export type ArticleSummary = Pick<
  ArticleRow,
  "id" | "slug" | "title" | "description" | "coverImage" | "tags" | "status"
> & {
  publishedAt: string | null;
  updatedAt: string;
  readingMinutes: number;
};

export type PublicArticle = ArticleSummary & {
  /** Rendered on the server, so readers never download the Markdown renderer. */
  html: string;
  /** The source, for "Copy as Markdown". */
  markdown: string;
  headings: ArticleHeading[];
  authorName: string;
  authorImage: string | null;
};

const toSummary = (row: ArticleRow): ArticleSummary => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  description: row.description,
  coverImage: row.coverImage,
  tags: row.tags,
  status: row.status,
  publishedAt: row.publishedAt?.toISOString() ?? null,
  updatedAt: row.updatedAt.toISOString(),
  readingMinutes: readingMinutes(row.content),
});

async function requireAdmin() {
  const user = (await getCurrentSession())?.user;
  if (!user || !isAdminLike(user)) {
    throw new UserFacingError("Only admins can manage articles");
  }
  return user;
}

// --- Public reads ---

export type ArticleCard = ArticleSummary & {
  authorName: string;
  authorImage: string | null;
};

// The index pages and filters on the client (baby-ui BlogGrid), so it loads every published card.
const MAX_LISTED = 300;

const listPublishedServerFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<ArticleCard[]> => {
    const rows = await db
      .select({
        article: articles,
        authorName: users.name,
        authorImage: users.image,
      })
      .from(articles)
      .innerJoin(users, eq(users.id, articles.authorId))
      .where(eq(articles.status, "published"))
      .orderBy(desc(articles.publishedAt))
      .limit(MAX_LISTED);
    return rows.map((row) => ({
      ...toSummary(row.article),
      authorName: row.authorName,
      authorImage: row.authorImage,
    }));
  }
);

export const listPublishedArticles = () => listPublishedServerFn();

const getPublishedServerFn = createServerFn({ method: "GET" })
  .validator((slug: unknown) => String(slug))
  .handler(async ({ data: slug }): Promise<PublicArticle | null> => {
    const [row] = await db
      .select({
        article: articles,
        authorName: users.name,
        authorImage: users.image,
      })
      .from(articles)
      .innerJoin(users, eq(users.id, articles.authorId))
      .where(and(eq(articles.slug, slug), eq(articles.status, "published")))
      .limit(1);
    if (!row) return null;
    const html = renderArticle(row.article.content);
    return {
      ...toSummary(row.article),
      html,
      markdown: row.article.content,
      headings: articleHeadings(html),
      authorName: row.authorName,
      authorImage: row.authorImage,
    };
  });

export const getPublishedArticle = (slug: string) =>
  getPublishedServerFn({ data: slug });

// --- Admin ---

const listAllServerFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<ActionResult<ArticleSummary[]>> =>
    runAction("Couldn't load articles", async () => {
      await requireAdmin();
      const rows = await db
        .select()
        .from(articles)
        .orderBy(desc(articles.updatedAt));
      return rows.map(toSummary);
    })
);

export const listAllArticles = () => listAllServerFn();

const getForEditServerFn = createServerFn({ method: "GET" })
  .validator((id: unknown) => String(id))
  .handler(
    async ({
      data: id,
    }): Promise<ActionResult<(ArticleInput & { id: string }) | null>> =>
      runAction("Couldn't load the article", async () => {
        await requireAdmin();
        if (!isEntityId(id)) return null;
        const [row] = await db
          .select()
          .from(articles)
          .where(eq(articles.id, id))
          .limit(1);
        if (!row) return null;
        return {
          id: row.id,
          title: row.title,
          slug: row.slug,
          description: row.description,
          content: row.content,
          coverImage: row.coverImage ?? "",
          tags: row.tags,
          status: row.status,
        };
      })
  );

export const getArticleForEdit = (id: string) =>
  getForEditServerFn({ data: id });

const saveServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string | null, ArticleInput])
  .handler(
    async ({
      data: [id, input],
    }): Promise<ActionResult<{ id: string; slug: string }>> =>
      runAction("The article couldn't be saved. Try again.", async () => {
        const user = await requireAdmin();
        const parsed = articleInputSchema.safeParse(input);
        if (!parsed.success) {
          throw new UserFacingError(parsed.error.issues[0].message);
        }
        const value = parsed.data;
        if (id !== null && !isEntityId(id)) {
          throw new UserFacingError("Article not found");
        }

        const [clash] = await db
          .select({ id: articles.id })
          .from(articles)
          .where(
            id
              ? and(eq(articles.slug, value.slug), ne(articles.id, id))
              : eq(articles.slug, value.slug)
          )
          .limit(1);
        if (clash) throw new UserFacingError("Another article uses that slug");

        const fields = {
          title: value.title,
          slug: value.slug,
          description: value.description,
          content: value.content,
          coverImage: value.coverImage || null,
          tags: value.tags,
          status: value.status,
        };

        if (!id) {
          const [row] = await db
            .insert(articles)
            .values({
              ...fields,
              authorId: user.id,
              publishedAt: value.status === "published" ? new Date() : null,
            })
            .returning({ id: articles.id, slug: articles.slug });
          return row;
        }

        const [current] = await db
          .select({ publishedAt: articles.publishedAt })
          .from(articles)
          .where(eq(articles.id, id))
          .limit(1);
        if (!current) throw new UserFacingError("Article not found");
        // First publish stamps the date; later edits and unpublishing keep it, so URLs keep their age.
        const publishedAt =
          value.status === "published"
            ? (current.publishedAt ?? new Date())
            : current.publishedAt;
        const [row] = await db
          .update(articles)
          .set({ ...fields, publishedAt })
          .where(eq(articles.id, id))
          .returning({ id: articles.id, slug: articles.slug });
        return row;
      })
  );

export const saveArticle = async (id: string | null, input: ArticleInput) => {
  await invalidateRouter();
  return saveServerFn({ data: [id, input] });
};

const deleteServerFn = createServerFn({ method: "POST" })
  .validator((id: unknown) => String(id))
  .handler(
    async ({ data: id }): Promise<ActionResult<string>> =>
      runAction("The article couldn't be deleted. Try again.", async () => {
        await requireAdmin();
        if (!isEntityId(id)) throw new UserFacingError("Article not found");
        await db.delete(articles).where(eq(articles.id, id));
        return id;
      })
  );

export const deleteArticle = async (id: string) => {
  await invalidateRouter();
  return deleteServerFn({ data: id });
};
