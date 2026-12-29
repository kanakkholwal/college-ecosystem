"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { useMemo, useState } from "react";
import {
  CommentThread as BabyCommentThread,
  type CommentThreadEvent,
  type ThreadComment,
} from "@/components/ui/comment-thread";
import { toast } from "@/components/ui/toast";
import {
  addSpaceCommentFn,
  deleteSpaceCommentFn,
  editSpaceCommentFn,
  type SpaceCommentView,
} from "~/actions/spaces";
import { type Identity, IdentityPicker } from "./identity-picker";

type Viewer = {
  alias: string | null;
  isAdmin: boolean;
  banned: boolean;
  settingsHref: string;
};

const ME = "me";

// The thread takes avatar initials from the first two words, so no "@", brackets or dots:
// "Quiet Otter OP" reads QO, "binod OP" reads BO.
const displayName = (c: SpaceCommentView) =>
  `${c.author.name}${c.isOp ? " OP" : ""}`;

// Authors get synthetic ids: real user ids never reach the client. The thread lets "me" edit and
// delete, so a viewer's own comments map to it; admins map every comment so they can delete any.
function toTree(
  comments: SpaceCommentView[],
  isAdmin: boolean
): ThreadComment[] {
  const node = (c: SpaceCommentView): ThreadComment => ({
    id: c.id,
    author: {
      id: c.mine || isAdmin ? ME : `${c.author.identity}:${c.author.name}`,
      name: displayName(c),
    },
    body: c.body,
    createdAt: formatDistanceToNowStrict(new Date(c.createdAt), {
      addSuffix: true,
    }),
    edited: c.edited,
  });
  return comments
    .filter((c) => !c.parentId)
    .map((c) => ({
      ...node(c),
      replies: comments.filter((r) => r.parentId === c.id).map(node),
    }));
}

/** baby-ui Comment Thread over Spaces comments, with the alias or anonymous choice above it. */
export function CommentThread({
  postId,
  comments,
  allowAnonymous,
  myHandle,
  viewer,
  onChange,
}: {
  postId: string;
  comments: SpaceCommentView[];
  allowAnonymous: boolean;
  myHandle: string | null;
  viewer: Viewer;
  onChange: () => void;
}) {
  const [identity, setIdentity] = useState<Identity>(
    viewer.alias || !allowAnonymous ? "alias" : "anonymous"
  );
  const initial = useMemo(
    () => toTree(comments, viewer.isAdmin),
    [comments, viewer.isAdmin]
  );
  const [tree, setTree] = useState(initial);
  const [source, setSource] = useState(comments);
  if (source !== comments) {
    setSource(comments);
    setTree(initial);
  }

  const me = {
    id: ME,
    name:
      identity === "anonymous"
        ? (myHandle ?? "Anonymous")
        : (viewer.alias ?? "You"),
  };

  const sync = async (event: CommentThreadEvent) => {
    if (event.type === "react") return;
    const result =
      event.type === "reply"
        ? await addSpaceCommentFn({
            data: {
              postId,
              parentId: event.parentId,
              body: event.comment.body,
              identity,
            },
          })
        : event.type === "edit"
          ? await editSpaceCommentFn({
              data: { id: event.id, body: event.body },
            })
          : await deleteSpaceCommentFn({ data: event.id });
    if (!result.ok) toast.error(result.error);
    // Reload either way: new comments get their real ids, failed changes roll back.
    onChange();
  };

  return (
    <section aria-label="Comments" className="flex flex-col gap-4">
      {!viewer.banned && allowAnonymous && (
        <div className="flex flex-col gap-2 rounded-2xl bg-card p-4">
          <span className="text-body font-medium text-foreground">
            Comment as
          </span>
          <IdentityPicker
            value={identity}
            onChange={setIdentity}
            alias={viewer.alias}
            allowAnonymous
            settingsHref={viewer.settingsHref}
          />
        </div>
      )}
      {!viewer.banned && !allowAnonymous && !viewer.alias && (
        <IdentityPicker
          value="alias"
          onChange={() => undefined}
          alias={null}
          allowAnonymous={false}
          settingsHref={viewer.settingsHref}
        />
      )}
      <BabyCommentThread
        comments={tree}
        onCommentsChange={(next, event) => {
          setTree(next);
          void sync(event);
        }}
        currentUser={me}
        reactions={[]}
        maxDepth={1}
        placeholder={
          viewer.banned ? "You can't comment right now" : "Add a comment"
        }
        labels={{
          addReaction: "React",
          empty: "No comments yet. Start the conversation.",
        }}
        // No resolve state or reactions in Spaces; the block has no props to drop them.
        className="[&_[data-resolve]]:hidden [&_button[aria-label=React]]:hidden"
      />
    </section>
  );
}
