import { notFound } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Plus, ShieldAlert } from "lucide-react";
import { Suspense } from "react";
import { BaseHeroSection } from "@/components/application/base-hero";
import { SpacePostTile } from "@/components/application/spaces/post-card";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import {
  getSpacesViewerFn,
  listSpacePostsFn,
  listSpacesFn,
} from "~/actions/spaces";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import { MASONRY, MasonrySkeleton, SORTS, type Sort } from "./shared";

const feedHref = (slug: string | undefined, sort: Sort, page = 1) => {
  const params = new URLSearchParams();
  if (sort !== "hot") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  const q = params.toString();
  return `/spaces${slug ? `/${slug}` : ""}${q ? `?${q}` : ""}`;
};

const chip = (active: boolean) =>
  cn(
    "inline-flex h-9 shrink-0 items-center rounded-full px-4 text-body outline-none transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring",
    active
      ? "bg-foreground text-background"
      : "bg-muted/70 text-muted-foreground hover:text-foreground"
  );

/** All spaces, or one: filter chips, Hot/New/Top, then posts in masonry columns. */
export function SpacesFeed({
  slug,
  sort,
  page,
}: {
  slug?: string;
  sort: Sort;
  page: number;
}) {
  const spaces = useServerData(["spaces/list"], () => listSpacesFn());
  const viewer = useServerData(["spaces/viewer"], () => getSpacesViewerFn());
  const space = slug ? spaces.find((s) => s.slug === slug) : undefined;
  if (slug && !space) throw notFound();

  return (
    <div className="mx-auto flex w-full max-w-(--max-app-width) flex-col gap-6 px-4 pb-12 md:px-6">
      <BaseHeroSection
        badge={space?.allowAnonymous ? "Anonymous allowed" : "Students only"}
        title={space ? space.name : "Spaces"}
        description={
          space
            ? space.description
            : "Posts, polls and confessions from students. Only signed-in students can see them."
        }
      >
        {!viewer.banned && (
          <ButtonLink
            href={`/spaces/new${space ? `?space=${space.slug}` : ""}`}
            variant="default"
          >
            <Plus aria-hidden="true" />
            New post
          </ButtonLink>
        )}
      </BaseHeroSection>

      {viewer.banned && (
        <p
          role="status"
          className="flex items-start gap-3 rounded-2xl bg-destructive/10 p-4 text-body text-foreground"
        >
          <ShieldAlert
            className="mt-0.5 size-5 shrink-0 text-destructive"
            aria-hidden="true"
          />
          You can read Spaces but not post, comment or vote:{" "}
          {viewer.banned.reason}
          {viewer.banned.expiresAt &&
            ` (until ${new Date(viewer.banned.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })})`}
        </p>
      )}

      <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between">
        <nav
          aria-label="Spaces"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 @3xl:mx-0 @3xl:px-0"
        >
          <Link
            href={feedHref(undefined, sort)}
            aria-current={!slug ? "page" : undefined}
            className={chip(!slug)}
          >
            All
          </Link>
          {spaces.map((s) => (
            <Link
              key={s.slug}
              href={feedHref(s.slug, sort)}
              aria-current={s.slug === slug ? "page" : undefined}
              className={chip(s.slug === slug)}
            >
              {s.name}
            </Link>
          ))}
        </nav>
        <nav
          aria-label="Sort"
          className="flex shrink-0 gap-1 rounded-full bg-muted/70 p-1"
        >
          {SORTS.map((s) => (
            <Link
              key={s.value}
              href={feedHref(slug, s.value)}
              aria-current={s.value === sort ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center rounded-full px-3.5 text-body outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                s.value === sort
                  ? "bg-background font-medium text-foreground shadow-(--surface-shadow)"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {s.label}
            </Link>
          ))}
        </nav>
      </div>

      <Suspense fallback={<MasonrySkeleton />}>
        <PostGrid
          slug={slug}
          sort={sort}
          page={page}
          canPost={!viewer.banned}
        />
      </Suspense>
    </div>
  );
}

function PostGrid({
  slug,
  sort,
  page,
  canPost,
}: {
  slug?: string;
  sort: Sort;
  page: number;
  canPost: boolean;
}) {
  const { posts, hasMore } = useServerData(
    ["spaces/posts", slug ?? "", sort, page],
    () => listSpacePostsFn({ data: { space: slug, sort, page } })
  );

  if (posts.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl bg-card px-6 py-16 text-center">
        <p className="text-body-lg font-medium text-foreground">
          {page > 1 ? "No more posts" : "Nothing here yet"}
        </p>
        <p className="max-w-sm text-body text-muted-foreground">
          {page > 1
            ? "You've reached the end."
            : "Be the first to post. Ask a question, start a poll or share something."}
        </p>
        {canPost && page === 1 && (
          <ButtonLink
            href={`/spaces/new${slug ? `?space=${slug}` : ""}`}
            variant="default"
          >
            <Plus aria-hidden="true" />
            New post
          </ButtonLink>
        )}
      </div>
    );
  }

  return (
    <>
      <div className={MASONRY}>
        {posts.map((post) => (
          <SpacePostTile key={post.id} post={post} />
        ))}
      </div>
      {(page > 1 || hasMore) && (
        <nav
          aria-label="Pages"
          className="flex items-center justify-center gap-2"
        >
          {page > 1 && (
            <ButtonLink href={feedHref(slug, sort, page - 1)} variant="ghost">
              <ChevronLeft aria-hidden="true" />
              Previous
            </ButtonLink>
          )}
          {hasMore && (
            <ButtonLink href={feedHref(slug, sort, page + 1)} variant="ghost">
              Next
              <ChevronRight aria-hidden="true" />
            </ButtonLink>
          )}
        </nav>
      )}
    </>
  );
}
