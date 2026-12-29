import { useQueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { ChevronLeft, EyeOff, Lock, MessageCircle, Pin } from "lucide-react";
import { Suspense } from "react";
import { AuthorTag } from "@/components/application/spaces/author";
import { CommentThread } from "@/components/application/spaces/comments";
import { ItemMenu } from "@/components/application/spaces/item-menu";
import { SpacePollView } from "@/components/application/spaces/poll";
import { AuthorAvatar } from "@/components/application/spaces/post-card";
import { spaceProse } from "@/components/application/spaces/prose";
import { VoteControl } from "@/components/application/spaces/vote";
import { RelativeTime } from "@/components/common/relative-time";
import { getSpacePostFn, getSpacesViewerFn } from "~/actions/spaces";
import { useServerData } from "~/lib/query";
import { Link, useRouter } from "~/lib/router";
import { useSettingsHref } from "./shared";
import { SpaceSidebar, SpaceSidebarSkeleton } from "./sidebar";

export function SpacePostPage({ postId }: { postId: string }) {
  const post = useServerData(["spaces/post", postId], () =>
    getSpacePostFn({ data: postId })
  );
  const viewer = useServerData(["spaces/viewer"], () => getSpacesViewerFn());
  const settingsHref = useSettingsHref();
  const { push } = useRouter();
  if (!post) throw notFound();
  const queryClient = useQueryClient();
  // Only this post and its sidebar refetch; a router invalidate would flash the page skeleton.
  const refresh = () =>
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["spaces/post", postId] }),
      queryClient.invalidateQueries({ queryKey: ["spaces/sidebar"] }),
    ]);

  return (
    <div className="@container mx-auto w-full max-w-(--max-app-width) px-4 pt-6 pb-16 md:px-6">
      <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6 @5xl:max-w-none @5xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Link
            href={`/spaces/${post.space.slug}`}
            className="inline-flex w-fit items-center gap-1 rounded-md text-body text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            {post.space.name}
          </Link>

          {post.hidden && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-2xl bg-warning/10 px-4 py-3 text-body text-foreground"
            >
              <EyeOff className="size-4 shrink-0" aria-hidden="true" />
              Hidden from students. Only admins can see this post until it is
              restored.
            </p>
          )}

          <article
            aria-labelledby="post-title"
            className={
              post.author.identity === "anonymous"
                ? "flex flex-col gap-4 rounded-3xl bg-linear-to-br from-primary/6 via-primary/2 to-card p-5 sm:p-6"
                : "flex flex-col gap-4 rounded-3xl bg-card p-5 sm:p-6"
            }
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <AuthorAvatar author={post.author} />
                <div className="min-w-0 leading-tight">
                  <AuthorTag author={post.author} className="text-body" />
                  <p className="text-caption text-muted-foreground">
                    in {post.space.name} ·{" "}
                    <RelativeTime date={post.createdAt} />
                  </p>
                </div>
              </div>
              <ItemMenu
                kind="post"
                id={post.id}
                canDelete={post.mine || viewer.isAdmin}
                isAdmin={viewer.isAdmin}
                realAuthor={post.author.real}
                postFlags={{
                  pinned: post.pinned,
                  locked: post.locked,
                  hidden: post.hidden,
                }}
                onChanged={refresh}
                onDone={() => push(`/spaces/${post.space.slug}`)}
              />
            </div>
            {(post.pinned || post.locked) && (
              <div className="flex flex-wrap gap-2">
                {post.pinned && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-caption font-medium text-foreground">
                    <Pin className="size-3.5" aria-hidden="true" />
                    Pinned
                  </span>
                )}
                {post.locked && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-caption font-medium text-foreground">
                    <Lock className="size-3.5" aria-hidden="true" />
                    Comments locked
                  </span>
                )}
              </div>
            )}
            <h1
              id="post-title"
              className="text-balance text-heading-sm font-semibold text-foreground"
            >
              {post.title}
            </h1>
            {post.html && (
              <div
                className={spaceProse}
                // Rendered by docvia on the server: raw HTML escaped, unsafe URLs and images dropped.
                // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitised renderer output
                dangerouslySetInnerHTML={{ __html: post.html }}
              />
            )}
            {post.poll && <SpacePollView postId={post.id} poll={post.poll} />}
            <div className="flex items-center gap-3 pt-1">
              <VoteControl
                postId={post.id}
                score={post.score}
                myVote={post.myVote}
              />
              <span className="inline-flex items-center gap-1.5 text-caption text-muted-foreground">
                <MessageCircle className="size-4" aria-hidden="true" />
                {post.commentCount}
              </span>
            </div>
          </article>

          <CommentThread
            postId={post.id}
            comments={post.comments}
            allowAnonymous={post.allowAnonymous}
            myHandle={post.myHandle}
            viewer={{
              alias: viewer.alias,
              isAdmin: viewer.isAdmin,
              // A locked thread reads like a ban for commenting; admins can still reply.
              banned: !!viewer.banned || (post.locked && !viewer.isAdmin),
              settingsHref,
            }}
            onChange={refresh}
          />
        </div>
        <aside
          aria-label={`About ${post.space.name}`}
          className="@5xl:sticky @5xl:top-20 @5xl:self-start"
        >
          <Suspense fallback={<SpaceSidebarSkeleton />}>
            <SpaceSidebar
              slug={post.space.slug}
              postId={post.id}
              canPost={!viewer.banned}
            />
          </Suspense>
        </aside>
      </div>
    </div>
  );
}
