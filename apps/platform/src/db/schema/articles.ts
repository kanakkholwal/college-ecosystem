import { type InferSelectModel, sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { ARTICLE_STATUSES } from "~/lib/articles/schema";
import { newId } from "../ids";
import { users } from "./auth-schema";

const ts = (name: string) => timestamp(name, { withTimezone: true });

// Decision (product): admin-written articles for SEO and AdSense review. Content is Markdown with
// docvia directives, stored as written and rendered to HTML per request (src/lib/articles).
export const articles = pgTable(
  "articles",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    content: text("content").notNull(),
    coverImage: text("cover_image"),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    status: text("status", { enum: ARTICLE_STATUSES })
      .notNull()
      .default("draft"),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    publishedAt: ts("published_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("articles_status", sql`${t.status} in ('draft', 'published')`),
    index("articles_published_idx").on(t.status, t.publishedAt.desc()),
  ]
);

export type ArticleRow = InferSelectModel<typeof articles>;
