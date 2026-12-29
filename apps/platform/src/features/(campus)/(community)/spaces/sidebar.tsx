import {
  ArrowBigUp,
  BarChart3,
  MessageCircle,
  Plus,
  VenetianMask,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ButtonLink } from "@/components/utils/link";
import { getSpaceSidebarFn } from "~/actions/spaces";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";

const compact = new Intl.NumberFormat("en", { notation: "compact" });

/** Reddit-style side column: about the space, its numbers, and more posts from it. */
export function SpaceSidebar({
  slug,
  postId,
  canPost,
}: {
  slug: string;
  postId: string;
  canPost: boolean;
}) {
  const data = useServerData(["spaces/sidebar", slug, postId], () =>
    getSpaceSidebarFn({ data: { slug, excludeId: postId } })
  );
  if (!data) return null;
  const { space, stats, more } = data;

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-labelledby="space-about"
        className="flex flex-col gap-4 rounded-3xl bg-card p-5"
      >
        <div className="flex flex-col gap-1">
          <h2
            id="space-about"
            className="text-body-lg font-semibold text-foreground"
          >
            {space.name}
          </h2>
          <p className="text-pretty text-body text-muted-foreground">
            {space.description}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-2">
          {[
            { label: "Posts", value: stats.posts },
            { label: "This week", value: stats.thisWeek },
            { label: "Comments", value: stats.comments },
          ].map((s) => (
            <div
              key={s.label}
              className="flex flex-col rounded-2xl bg-background/70 px-3 py-2.5"
            >
              <dt className="text-caption text-muted-foreground">{s.label}</dt>
              <dd className="text-body-lg font-semibold tabular-nums text-foreground">
                {compact.format(s.value)}
              </dd>
            </div>
          ))}
        </dl>
        {space.allowAnonymous && (
          <p className="flex items-center gap-2 text-caption text-muted-foreground">
            <VenetianMask className="size-4" aria-hidden="true" />
            Anonymous posts allowed here
          </p>
        )}
        {canPost && (
          <ButtonLink
            href={`/spaces/new?space=${space.slug}`}
            variant="default"
            className="w-full"
          >
            <Plus aria-hidden="true" />
            New post in {space.name}
          </ButtonLink>
        )}
      </section>

      {more.length > 0 && (
        <section
          aria-labelledby="space-more"
          className="flex flex-col gap-1 rounded-3xl bg-card p-3"
        >
          <h2
            id="space-more"
            className="px-2 pt-1 pb-2 text-body font-medium text-foreground"
          >
            More in {space.name}
          </h2>
          {more.map((post) => (
            <Link
              key={post.id}
              href={`/spaces/${space.slug}/${post.id}`}
              className="flex flex-col gap-1 rounded-2xl px-2 py-2.5 outline-none transition-colors duration-(--duration-fast) hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="line-clamp-2 text-body text-foreground">
                {post.title}
              </span>
              <span className="flex items-center gap-3 text-caption text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <ArrowBigUp className="size-3.5" aria-hidden="true" />
                  {post.score}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageCircle className="size-3.5" aria-hidden="true" />
                  {post.commentCount}
                </span>
                {post.kind === "poll" && (
                  <span className="inline-flex items-center gap-1">
                    <BarChart3 className="size-3.5" aria-hidden="true" />
                    Poll
                  </span>
                )}
                {post.anonymous && (
                  <VenetianMask className="size-3.5" aria-label="Anonymous" />
                )}
              </span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

export function SpaceSidebarSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <Skeleton className="h-64 w-full rounded-3xl" />
      <Skeleton className="h-72 w-full rounded-3xl" />
    </div>
  );
}
