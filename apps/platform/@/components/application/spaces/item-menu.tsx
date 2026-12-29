"use client";

import { Ban, MoreHorizontal, Trash2, UserSearch } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ButtonLink } from "@/components/utils/link";
import {
  banFromSpacesFn,
  deleteSpaceCommentFn,
  deleteSpacePostFn,
} from "~/actions/spaces";

const BAN_DAYS = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "forever", label: "Until lifted" },
];

/** Delete for the author or an admin; admins can also ban the real author from every space. */
export function ItemMenu({
  kind,
  id,
  canDelete,
  isAdmin,
  realAuthor,
  onDone,
}: {
  kind: "post" | "comment";
  /** Admins only, sent by the server; revealed on request so it isn't on screen by default. */
  realAuthor?: { username: string; name: string };
  id: string;
  canDelete: boolean;
  isAdmin: boolean;
  onDone: () => void;
}) {
  const [banOpen, setBanOpen] = useState(false);
  const [whoOpen, setWhoOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("7");
  const [busy, setBusy] = useState(false);
  if (!canDelete && !isAdmin) return null;

  const remove = async () => {
    const result =
      kind === "post"
        ? await deleteSpacePostFn({ data: id })
        : await deleteSpaceCommentFn({ data: id });
    if (result.ok) {
      toast.success(kind === "post" ? "Post deleted" : "Comment deleted");
      onDone();
    } else toast.error(result.error);
  };

  const ban = async () => {
    setBusy(true);
    const result = await banFromSpacesFn({
      data: {
        ...(kind === "post" ? { postId: id } : { commentId: id }),
        reason,
        days: days === "forever" ? null : Number(days),
      },
    });
    setBusy(false);
    if (result.ok) {
      toast.success("Banned from Spaces");
      setBanOpen(false);
    } else toast.error(result.error);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`More actions for this ${kind}`}
              className="relative z-10"
            />
          }
        >
          <MoreHorizontal aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {canDelete && (
            <DropdownMenuItem
              onClick={() => setConfirmDelete(true)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 aria-hidden="true" />
              Delete {kind}
            </DropdownMenuItem>
          )}
          {isAdmin && realAuthor && (
            <DropdownMenuItem onClick={() => setWhoOpen(true)}>
              <UserSearch aria-hidden="true" />
              Who wrote this?
            </DropdownMenuItem>
          )}
          {isAdmin && (
            <DropdownMenuItem onClick={() => setBanOpen(true)}>
              <Ban aria-hidden="true" />
              Ban author
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={kind === "post" ? "Delete this post?" : "Delete this comment?"}
        description="It disappears for everyone straight away."
        consequences={
          kind === "post"
            ? ["Its comments, votes and poll answers go with it."]
            : ["Replies to it are deleted too."]
        }
        irreversible
        confirmLabel={kind === "post" ? "Delete post" : "Delete comment"}
        tone="destructive"
        onConfirm={remove}
      />
      {isAdmin && realAuthor && (
        <Dialog open={whoOpen} onOpenChange={setWhoOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Who wrote this</DialogTitle>
              <DialogDescription>
                Only admins can see this. Students only ever see the alias or
                the anonymous name.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-1 rounded-2xl bg-muted/60 p-4">
              <p className="text-body-lg font-medium text-foreground">
                {realAuthor.name}
              </p>
              <p className="text-body text-muted-foreground">
                @{realAuthor.username}
              </p>
            </div>
            <DialogFooter>
              <ButtonLink href={`/u/${realAuthor.username}`} variant="ghost">
                Open profile
              </ButtonLink>
              <Button
                variant="destructive"
                onClick={() => {
                  setWhoOpen(false);
                  setBanOpen(true);
                }}
              >
                <Ban aria-hidden="true" />
                Ban from Spaces
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <Dialog open={banOpen} onOpenChange={setBanOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ban from Spaces</DialogTitle>
            <DialogDescription>
              They can still read, but can't post, comment or vote anywhere in
              Spaces.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason, shown to them"
              maxLength={200}
            />
            <ToggleGroup
              type="single"
              variant="segmented"
              label="Ban length"
              value={days}
              onValueChange={(v) => typeof v === "string" && v && setDays(v)}
              className="w-full *:flex-1"
            >
              {BAN_DAYS.map((d) => (
                <ToggleGroupItem key={d.value} value={d.value}>
                  {d.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setBanOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={ban} loading={busy}>
              Ban
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
