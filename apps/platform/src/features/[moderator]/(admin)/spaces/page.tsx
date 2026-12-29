"use client";

import { Archive, ArchiveRestore, Pencil, Plus, VenetianMask } from "lucide-react";
import { useState } from "react";
import {
  DashboardHeader,
  DashboardSection,
} from "@/components/application/dashboard/primitives";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import {
  type AdminSpaceRow,
  listAdminSpacesFn,
  listSpaceBansFn,
  saveSpaceFn,
  setSpaceArchivedFn,
  unbanFromSpacesFn,
} from "~/actions/spaces";
import { useServerData } from "~/lib/query";
import { invalidateRouter } from "~/lib/router-ref";
import { slugify } from "~/lib/articles/schema";

type Draft = { id: string | null; name: string; slug: string; description: string; allowAnonymous: boolean };
const EMPTY: Draft = { id: null, name: "", slug: "", description: "", allowAnonymous: false };

export default function AdminSpacesPage() {
  const spaces = useServerData(["admin/spaces"], () => listAdminSpacesFn());
  const bans = useServerData(["admin/spaces/bans"], () => listSpaceBansFn());
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => void invalidateRouter();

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

  const toggleArchive = async (space: AdminSpaceRow) => {
    const result = await setSpaceArchivedFn({ data: { id: space.id, archived: !space.archived } });
    if (result.ok) refresh();
    else toast.error(result.error);
  };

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
        context="Only admins add spaces. Archive one to hide it and its posts without deleting anything."
        actions={
          <Button onClick={() => setDraft(EMPTY)}>
            <Plus aria-hidden="true" />
            New space
          </Button>
        }
      />

      <DashboardSection id="spaces-list" title="All spaces">
        <ul className="flex flex-col gap-2">
          {spaces.map((space) => (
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
                </p>
                <p className="truncate text-caption text-muted-foreground">
                  /spaces/{space.slug} · {space.posts} {space.posts === 1 ? "post" : "posts"} · {space.description}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setDraft({ ...space })}>
                <Pencil aria-hidden="true" />
                Edit
              </Button>
              <Button variant="ghost" size="sm" onClick={() => toggleArchive(space)}>
                {space.archived ? <ArchiveRestore aria-hidden="true" /> : <Archive aria-hidden="true" />}
                {space.archived ? "Restore" : "Archive"}
              </Button>
            </li>
          ))}
        </ul>
      </DashboardSection>

      <DashboardSection id="spaces-bans" title="Banned from Spaces">
        {bans.length === 0 ? (
          <p className="rounded-2xl bg-card px-5 py-8 text-center text-body text-muted-foreground">
            Nobody is banned.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {bans.map((ban) => (
              <li key={ban.userId} className="flex flex-wrap items-center gap-3 rounded-2xl bg-card p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-body font-medium text-foreground">
                    {ban.name} <span className="font-normal text-muted-foreground">@{ban.username}</span>
                  </p>
                  <p className="text-caption text-muted-foreground">
                    {ban.reason} ·{" "}
                    {ban.expiresAt
                      ? `until ${new Date(ban.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                      : "until lifted"}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => unban(ban.userId)}>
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
            <DialogDescription>Shown to every student in the Spaces filter row.</DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="flex flex-col gap-4">
              <Input
                aria-label="Name"
                placeholder="Name, e.g. Sports"
                value={draft.name}
                maxLength={40}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    name: e.target.value,
                    slug: draft.id ? draft.slug : slugify(e.target.value).slice(0, 40),
                  })
                }
              />
              <Input
                aria-label="Slug"
                placeholder="slug"
                value={draft.slug}
                maxLength={40}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
              />
              <Input
                aria-label="Description"
                placeholder="One line on what belongs here"
                value={draft.description}
                maxLength={160}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
              <label className="flex items-center justify-between gap-4 text-body text-foreground">
                <span>
                  Allow anonymous posts
                  <span className="block text-caption text-muted-foreground">
                    Students can post with a per-thread random name.
                  </span>
                </span>
                <Switch
                  checked={draft.allowAnonymous}
                  onCheckedChange={(checked) => setDraft({ ...draft, allowAnonymous: !!checked })}
                />
              </label>
            </div>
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
