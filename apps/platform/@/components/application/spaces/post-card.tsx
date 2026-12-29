import { formatDistanceToNowStrict } from "date-fns";
import {
  BarChart3,
  MessageCircle,
  Pin,
  Quote,
  VenetianMask,
} from "lucide-react";
import { RelativeTime } from "@/components/common/relative-time";
import {
  ShowcaseCard,
  ShowcaseCardAction,
  ShowcaseCardFooter,
  ShowcaseCardLink,
  ShowcaseCardPreview,
} from "@/components/ui/showcase-card";
import { cn } from "@/lib/utils";
import type { SpaceAuthor, SpacePostCard } from "~/actions/spaces";
import { Link } from "~/lib/router";
import { initials } from "~/utils/string";
import { VoteControl } from "./vote";

export const postHref = (post: Pick<SpacePostCard, "id" | "space">) =>
  `/spaces/${post.space.slug}/${post.id}`;

/** Masonry tile: anonymous posts read as confessions, everything else as a discussion card. */
export function SpacePostTile({ post }: { post: SpacePostCard }) {
  return post.author.identity === "anonymous" ? (
    <ConfessionCard post={post} />
  ) : (
    <DiscussionCard post={post} />
  );
}

/** Alias initials on the accent tint, or a mask for anonymous; never a photo, never the real name. */
export function AuthorAvatar({
  author,
  className,
}: {
  author: SpaceAuthor;
  className?: string;
}) {
  return author.identity === "anonymous" ? (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background",
        className
      )}
      aria-hidden="true"
    >
      <VenetianMask className="size-4" />
    </span>
  ) : (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-primary/12 text-caption font-semibold text-primary",
        className
      )}
      aria-hidden="true"
    >
      {initials(author.name.replace(/_/g, " "))}
    </span>
  );
}

function Byline({ post }: { post: SpacePostCard }) {
  const name =
    post.author.identity === "anonymous"
      ? post.author.name
      : `@${post.author.name}`;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <AuthorAvatar author={post.author} />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-body font-medium text-foreground">{name}</p>
        <p className="truncate text-caption text-muted-foreground">
          in {post.space.name} · <RelativeTime date={post.createdAt} />
        </p>
      </div>
    </div>
  );
}

function PollPreview({
  poll,
}: {
  poll: NonNullable<SpacePostCard["pollPreview"]>;
}) {
  const top = poll.options
    .map((label, i) => ({ label, count: poll.counts[i] }))
    .slice(0, 3);
  const closed = poll.closesAt
    ? new Date(poll.closesAt).getTime() < Date.now()
    : false;
  return (
    <div className="flex flex-col gap-1.5">
      {top.map((o) => {
        const share = poll.total ? Math.round((o.count / poll.total) * 100) : 0;
        return (
          <div
            key={o.label}
            className="relative overflow-hidden rounded-lg bg-background/70 px-3 py-2"
          >
            <div
              className="absolute inset-y-0 left-0 bg-foreground/8"
              style={{ width: `${share}%` }}
            />
            <div className="relative flex items-center justify-between gap-3 text-body">
              <span className="truncate text-foreground">{o.label}</span>
              <span className="shrink-0 tabular-nums text-caption text-muted-foreground">
                {share}%
              </span>
            </div>
          </div>
        );
      })}
      <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
        <BarChart3 className="size-3.5" aria-hidden="true" />
        {poll.options.length > 3 && `${poll.options.length - 3} more · `}
        {poll.total} {poll.total === 1 ? "vote" : "votes"} ·{" "}
        {closed
          ? "closed"
          : poll.closesAt
            ? `closes in ${formatDistanceToNowStrict(new Date(poll.closesAt))}`
            : "open"}
      </p>
    </div>
  );
}

function DiscussionCard({ post }: { post: SpacePostCard }) {
  return (
    <article className="relative flex flex-col gap-4 rounded-3xl bg-card p-5 transition-colors duration-(--duration-fast) hover:bg-muted/70">
      <div className="flex items-start justify-between gap-3">
        <Byline post={post} />
        {post.pinned && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-caption font-medium text-foreground">
            <Pin className="size-3" aria-hidden="true" />
            Pinned
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-balance text-body-lg font-semibold text-foreground">
          <Link
            href={postHref(post)}
            className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {post.title}
          </Link>
        </h3>
        {post.excerpt && (
          <p className="line-clamp-3 text-pretty text-body text-muted-foreground">
            {post.excerpt}
          </p>
        )}
      </div>
      {post.pollPreview && <PollPreview poll={post.pollPreview} />}
      <div className="flex items-center gap-2">
        <VoteControl postId={post.id} score={post.score} myVote={post.myVote} />
        <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-muted/70 px-3 text-caption font-medium text-muted-foreground">
          <MessageCircle className="size-4" aria-hidden="true" />
          {post.commentCount}
        </span>
      </div>
    </article>
  );
}

// Decision (product): confessions get the showcase treatment, the words as the preview, so the
// anonymous space reads differently from the discussion spaces at a glance.
function ConfessionCard({ post }: { post: SpacePostCard }) {
  return (
    <ShowcaseCard variant="solid" className="h-auto rounded-3xl">
      <ShowcaseCardPreview className="relative flex flex-col gap-4 bg-linear-to-br from-primary/6 via-primary/2 to-card p-5">
        <Quote
          className="pointer-events-none absolute top-4 right-4 size-14 text-primary/10"
          aria-hidden="true"
        />
        <div className="flex items-center gap-2.5">
          <AuthorAvatar author={post.author} className="size-7" />
          <span className="text-body font-medium text-foreground">
            {post.author.name}
          </span>
        </div>
        <p className="text-balance text-body-lg font-semibold text-foreground">
          {post.title}
        </p>
        {post.excerpt && (
          <p className="line-clamp-6 text-pretty text-body text-muted-foreground">
            {post.excerpt}
          </p>
        )}
      </ShowcaseCardPreview>
      <ShowcaseCardLink
        href={postHref(post)}
        aria-label={`Open confession: ${post.title}`}
      />
      <ShowcaseCardFooter className="justify-between px-5 py-3">
        <span className="text-caption text-muted-foreground">
          <RelativeTime date={post.createdAt} /> · {post.commentCount}{" "}
          {post.commentCount === 1 ? "reply" : "replies"}
        </span>
        <ShowcaseCardAction>
          <VoteControl
            postId={post.id}
            score={post.score}
            myVote={post.myVote}
          />
        </ShowcaseCardAction>
      </ShowcaseCardFooter>
    </ShowcaseCard>
  );
}
