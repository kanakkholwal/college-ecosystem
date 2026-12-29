import { type InferSelectModel, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { newId } from "../ids";
import { users } from "./auth-schema";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();

export const SPACE_POST_KINDS = ["text", "poll"] as const;
export const SPACE_IDENTITIES = ["alias", "anonymous"] as const;

// Decision (product): a fixed, admin-curated set of spaces (seeded in migration 0002); only admins
// add more. `allowAnonymous` gates per-thread anonymous posting, meant for Confessions.
export const spaces = pgTable("spaces", {
  id: text("id").primaryKey().$defaultFn(newId),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  allowAnonymous: boolean("allow_anonymous").notNull().default(false),
  position: integer("position").notNull().default(0),
  archived: boolean("archived").notNull().default(false),
  /** Read-only: nobody but admins can start new posts. */
  locked: boolean("locked").notNull().default(false),
  createdAt: createdAt(),
});

// Decision (product): `authorId` is always the real account so admins can act on abuse; it never
// leaves the server for non-admins. `aliasName` snapshots the alias at post time; anonymous posts
// carry a per-thread `handle` instead. Text only: no images, so no media storage.
export const spacePosts = pgTable(
  "space_posts",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: SPACE_POST_KINDS }).notNull().default("text"),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    identity: text("identity", { enum: SPACE_IDENTITIES }).notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    aliasName: text("alias_name"),
    handle: text("handle"),
    pollOptions: text("poll_options").array(),
    pollMultiple: boolean("poll_multiple").notNull().default(false),
    pollClosesAt: ts("poll_closes_at"),
    score: integer("score").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    hidden: boolean("hidden").notNull().default(false),
    // Admin-only flags: pinned leads its space's feed, locked stops new comments.
    pinned: boolean("pinned").notNull().default(false),
    locked: boolean("locked").notNull().default(false),
    createdAt: createdAt(),
    editedAt: ts("edited_at"),
  },
  (t) => [
    check("space_posts_kind", sql`${t.kind} in ('text', 'poll')`),
    check("space_posts_identity", sql`${t.identity} in ('alias', 'anonymous')`),
    check(
      "space_posts_poll_shape",
      sql`${t.kind} <> 'poll' or cardinality(${t.pollOptions}) between 2 and 8`
    ),
    index("space_posts_space_created_idx").on(t.spaceId, t.createdAt.desc()),
    index("space_posts_created_idx").on(t.createdAt.desc()),
    index("space_posts_author_idx").on(t.authorId),
  ]
);

export const spaceVotes = pgTable(
  "space_votes",
  {
    postId: text("post_id")
      .notNull()
      .references(() => spacePosts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    value: smallint("value").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.userId] }),
    check("space_votes_value", sql`${t.value} in (-1, 1)`),
  ]
);

/** One row per chosen option; a single-choice poll keeps at most one row per user. */
export const spacePollVotes = pgTable(
  "space_poll_votes",
  {
    postId: text("post_id")
      .notNull()
      .references(() => spacePosts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    option: smallint("option").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.userId, t.option] })]
);

export const spaceComments = pgTable(
  "space_comments",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    postId: text("post_id")
      .notNull()
      .references(() => spacePosts.id, { onDelete: "cascade" }),
    // One reply level: a reply's parent is always a top-level comment.
    parentId: text("parent_id"),
    body: text("body").notNull(),
    identity: text("identity", { enum: SPACE_IDENTITIES }).notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    aliasName: text("alias_name"),
    handle: text("handle"),
    hidden: boolean("hidden").notNull().default(false),
    createdAt: createdAt(),
    editedAt: ts("edited_at"),
  },
  (t) => [
    check(
      "space_comments_identity",
      sql`${t.identity} in ('alias', 'anonymous')`
    ),
    index("space_comments_post_idx").on(t.postId, t.createdAt),
  ]
);

/** Read access stays; a banned user can't post, comment or vote in any space. */
export const spaceBans = pgTable("space_bans", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  bannedBy: text("banned_by").notNull(),
  expiresAt: ts("expires_at"),
  createdAt: createdAt(),
});

export type Space = InferSelectModel<typeof spaces>;
export type SpacePost = InferSelectModel<typeof spacePosts>;
export type SpaceComment = InferSelectModel<typeof spaceComments>;
