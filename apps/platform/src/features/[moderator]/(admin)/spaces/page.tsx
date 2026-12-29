"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  Trash2,
  VenetianMask,
} from "lucide-react";
import { Suspense, useState } from "react";
import {
  DashboardHeader,
  DashboardSection,
} from "@/components/application/dashboard/primitives";
import { KpiGridSkeleton } from "@/components/application/stats-card";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { RelativeTime } from "@/components/common/relative-time";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import {
  type AdminSpaceRow,
  deleteSpaceCommentFn,
  deleteSpacePostFn,
  listAdminSpacesFn,
  listModerationFn,
  listSpaceBansFn,
  type ModerationItem,
  moveSpaceFn,
  saveSpaceFn,
  setCommentHiddenFn,
  setPostFlagsFn,
  setSpaceFlagsFn,
  unbanFromSpacesFn,
} from "~/actions/spaces";
import { slugify } from "~/lib/articles/schema";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import { SpacesInsights } from "./insights";

type Draft = {
  id: string | null;
  name: string;
  slug: string;
  description: string;
  allowAnonymous: boolean;
};
const EMPTY: Draft = {
  id: null,
  name: "",
  slug: "",
  description: "",
  allowAnonymous: false,
};

export default function AdminSpacesPage() {
  const spaces = useServerData(["admin/spaces"], () => listAdminSpacesFn());
  const bans = useServerData(["admin/spaces/bans"], () => listSpaceBansFn());
  const [draft, setDraft] = useState<Draft | null>(null);
  const moderation = useServerData(["admin/spaces/moderation"], () =>
    listModerationFn()
  );
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<ModerationItem | null>(null);
  const queryClient = useQueryClient();
  // Refetch this page's lists only; a router invalidate would flash the page skeleton.
  const refresh = () =>
    void queryClient.invalidateQueries({
      predicate: (q) => String(q.queryKey[0]).startsWith("admin/spaces"),
    });
  const run = async (
    action: Promise<{ ok: boolean; error?: string }>,
    done: string
  ) => {
    const result = await action;
    if (result.ok) {
      toast.success(done);
      refresh();
    } else toast.error(result.error ?? "Something went wrong");
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    const { id, ...values } = draft;
    const result = await saveSpaceFn({ data: { id, values } });
    setBusy(false);
    if (result.ok) {
      toast.success(id ? "Space updated" : "Space created");
      setDraft(null);
      refresh();
    } else toast.error(result.error);
  };

  const toggleArchive = (space: AdminSpaceRow) =>
    run(
      setSpaceFlagsFn({ data: { id: space.id, archived: !space.archived } }),
      space.archived ? `${space.name} restored` : `${space.name} archived`
    );
  const toggleLock = (space: AdminSpaceRow) =>
    run(
      setSpaceFlagsFn({ data: { id: space.id, locked: !space.locked } }),
      space.locked ? `${space.name} reopened` : `${space.name} is read-only`
    );
  const move = (space: AdminSpaceRow, direction: "up" | "down") =>
    run(moveSpaceFn({ data: { id: space.id, direction } }), "Order saved");
  const toggleHidden = (item: ModerationItem) =>
    run(
      item.kind === "post"
        ? setPostFlagsFn({ data: { id: item.id, hidden: !item.hidden } })
        : setCommentHiddenFn({ data: { id: item.id, hidden: !item.hidden } }),
      item.hidden ? "Visible again" : "Hidden from students"
    );

  const unban = async (userId: string) => {
    const result = await unbanFromSpacesFn({ data: userId });
    if (result.ok) {
      toast.success("Ban lifted");
      refresh();
    } else toast.error(result.error);
  };

  return (
    <div className="@container flex w-full flex-col gap-8">
      <DashboardHeader
        title="Spaces"
        context="Add, order and lock spaces, and keep an eye on what's being posted. Archive hides a space without deleting anything."
        actions={
          <Button onClick={() => setDraft(EMPTY)}>
            <Plus aria-hidden="true" />
            New space
          </Button>
        }
      />

      <Suspense fallback={<KpiGridSkeleton />}>
        <SpacesInsights />
      </Suspense>

      <DashboardSection id="spaces-list" title="All spaces">
        <ul className="flex flex-col gap-2">
          {spaces.map((space, index) => (
            <li
              key={space.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl bg-card p-4 data-[archived=true]:opacity-60"
              data-archived={space.archived}
            >
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-body font-medium text-foreground">
                  {space.name}
                  {space.allowAnonymous && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-caption text-primary">
                      <VenetianMask className="size-3.5" aria-hidden="true" />
                      Anonymous
                    </span>
                  )}
                  {space.archived && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-caption text-muted-foreground">
                      Archived
                    </span>
                  )}
                  {space.locked && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-caption text-muted-foreground">
                      <Lock className="size-3" aria-hidden="true" />
                      Read-only
                    </span>
                  )}
                </p>
                <p className="truncate text-caption text-muted-foreground">
                  /spaces/{space.slug} · {space.posts}{" "}
                  {space.posts === 1 ? "post" : "posts"} · {space.description}
                </p>
              </div>
              <div className="flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move ${space.name} up`}
                  disabled={index === 0}
                  onClick={() => move(space, "up")}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move ${space.name} down`}
                  disabled={index === spaces.length - 1}
                  onClick={() => move(space, "down")}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => toggleLock(space)}
              >
                {space.locked ? (
                  <LockOpen aria-hidden="true" />
                ) : (
                  <Lock aria-hidden="true" />
                )}
                {space.locked ? "Reopen" : "Lock"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDraft({ ...space })}
              >
                <Pencil aria-hidden="true" />
                Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => toggleArchive(space)}
              >
                {space.archived ? (
                  <ArchiveRestore aria-hidden="true" />
                ) : (
                  <Archive aria-hidden="true" />
                )}
                {space.archived ? "Restore" : "Archive"}
              </Button>
            </li>
          ))}
        </ul>
      </DashboardSection>

      <DashboardSection
        id="spaces-moderation"
        title="Latest posts and comments"
      >
        {moderation.length === 0 ? (
          <p className="rounded-2xl bg-card px-5 py-8 text-center text-body text-muted-foreground">
            Nothing posted yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {moderation.map((item) => (
              <li
                key={`${item.kind}-${item.id}`}
                data-hidden={item.hidden}
                className="flex flex-wrap items-start gap-3 rounded-2xl bg-card p-4 data-[hidden=true]:opacity-60"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 text-caption text-muted-foreground">
                    <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground">
                      {item.kind === "post" ? "Post" : "Comment"}
                    </span>
                    {item.space.name} · {item.shownAs} ·{" "}
                    <span className="text-foreground">
                      {item.author.name} (@{item.author.username})
                    </span>{" "}
                    · <RelativeTime date={item.createdAt} />
                    {item.hidden && (
                      <span className="font-medium text-warning">Hidden</span>
                    )}
                  </p>
                  <Link
                    href={`/spaces/${item.space.slug}/${item.postId}`}
                    className="mt-1 line-clamp-2 text-body text-foreground underline-offset-4 hover:underline"
                  >
                    {item.text}
                  </Link>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleHidden(item)}
                >
                  {item.hidden ? (
                    <Eye aria-hidden="true" />
                  ) : (
                    <EyeOff aria-hidden="true" />
                  )}
                  {item.hidden ? "Restore" : "Hide"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setToDelete(item)}
                >
                  <Trash2 aria-hidden="true" />
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DashboardSection>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={
          toDelete?.kind === "post"
            ? "Delete this post?"
            : "Delete this comment?"
        }
        description="Hiding keeps it restorable; deleting removes it for good."
        consequences={
          toDelete?.kind === "post"
            ? ["Its comments, votes and poll answers go with it."]
            : ["Replies to it are deleted too."]
        }
        irreversible
        confirmLabel="Delete"
        tone="destructive"
        onConfirm={() => {
          if (!toDelete) return;
          void run(
            toDelete.kind === "post"
              ? deleteSpacePostFn({ data: toDelete.id })
              : deleteSpaceCommentFn({ data: toDelete.id }),
            "Deleted"
          );
          setToDelete(null);
        }}
      />

      <DashboardSection id="spaces-bans" title="Banned from Spaces">
        {bans.length === 0 ? (
          <p className="rounded-2xl bg-card px-5 py-8 text-center text-body text-muted-foreground">
            Nobody is banned.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {bans.map((ban) => (
              <li
                key={ban.userId}
                className="flex flex-wrap items-center gap-3 rounded-2xl bg-card p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-body font-medium text-foreground">
                    {ban.name}{" "}
                    <span className="font-normal text-muted-foreground">
                      @{ban.username}
                    </span>
                  </p>
                  <p className="text-caption text-muted-foreground">
                    {ban.reason} ·{" "}
                    {ban.expiresAt
                      ? `until ${new Date(ban.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                      : "until lifted"}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => unban(ban.userId)}
                >
                  Lift ban
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DashboardSection>

      <Dialog open={!!draft} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit space" : "New space"}</DialogTitle>
            <DialogDescription>
              Shown to every student in the Spaces filter row.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <FieldGroup className="gap-5">
              <Field>
                <FieldLabel htmlFor="space-name">Name</FieldLabel>
                <Input
                  id="space-name"
                  placeholder="Sports"
                  value={draft.name}
                  maxLength={40}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      name: e.target.value,
                      slug: draft.id
                        ? draft.slug
                        : slugify(e.target.value).slice(0, 40),
                    })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="space-slug">Link</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <InputGroupText>/spaces/</InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    id="space-slug"
                    placeholder="sports"
                    value={draft.slug}
                    maxLength={40}
                    onChange={(e) =>
                      setDraft({ ...draft, slug: e.target.value })
                    }
                  />
                </InputGroup>
                <FieldDescription>
                  {draft.id
                    ? "Changing it breaks links people already shared."
                    : "Filled from the name; lowercase letters, numbers and dashes."}
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="space-description">Description</FieldLabel>
                <Textarea
                  id="space-description"
                  placeholder="One line on what belongs here"
                  value={draft.description}
                  maxLength={160}
                  rows={2}
                  onChange={(e) =>
                    setDraft({ ...draft, description: e.target.value })
                  }
                />
                <FieldDescription className="flex justify-between gap-3">
                  <span>Shown under the space name and in its sidebar.</span>
                  <span className="tabular-nums">
                    {draft.description.length}/160
                  </span>
                </FieldDescription>
              </Field>
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-muted/60 p-4">
                <div id="space-anon-label" className="flex flex-col gap-0.5">
                  <span className="flex items-center gap-2 text-body font-medium text-foreground">
                    <VenetianMask className="size-4" aria-hidden="true" />
                    Allow anonymous posts
                  </span>
                  <span className="text-caption text-muted-foreground">
                    Students can post with a per-thread random name. Admins
                    still see who wrote it.
                  </span>
                </div>
                <Switch
                  aria-labelledby="space-anon-label"
                  checked={draft.allowAnonymous}
                  onCheckedChange={(checked) =>
                    setDraft({ ...draft, allowAnonymous: !!checked })
                  }
                />
              </div>
            </FieldGroup>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button onClick={save} loading={busy}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
