"use client";

import { Trash2 } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { deleteRoom, updateRoom } from "~/actions/common.room";
import { callAction } from "~/lib/call-action";
import { useRouter } from "~/lib/router";

type Status = "available" | "occupied";

export function RoomControls({
  roomId,
  roomNumber,
  status,
  userId,
  canDelete,
}: {
  roomId: string;
  roomNumber: string;
  status: Status;
  userId: string;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // The confirmed value keeps a success from flashing back before the refresh lands.
  const [confirmed, setConfirmed] = useState(status);
  const [seen, setSeen] = useState(status);
  if (status !== seen) {
    setSeen(status);
    setConfirmed(status);
  }
  const [optimistic, setOptimistic] = useOptimistic(confirmed);
  const occupied = optimistic === "occupied";

  const setStatus = (checked: boolean) => {
    const next: Status = checked ? "occupied" : "available";
    startTransition(async () => {
      setOptimistic(next);
      const toastId = toast.loading(`Marking ${roomNumber} ${next}...`);
      const res = await callAction(() =>
        updateRoom(
          roomId,
          { currentStatus: next, lastUpdatedTime: new Date() },
          { userId }
        )
      );
      // On failure the optimistic value rolls back when the transition ends.
      if (!res.ok) {
        toast.error(res.error, { id: toastId });
        return;
      }
      toast.success(`${roomNumber} is now ${next}`, { id: toastId });
      startTransition(() => setConfirmed(next));
      router.refresh();
    });
  };

  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = () => {
    startTransition(async () => {
      const toastId = toast.loading(`Deleting ${roomNumber}...`);
      const res = await callAction(() => deleteRoom(roomId));
      if (!res.ok) {
        toast.error(res.error, { id: toastId });
        return;
      }
      toast.success(`${roomNumber} deleted`, { id: toastId });
      router.refresh();
    });
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 bg-card">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 text-body">
        <span className="flex min-w-0 flex-col">
          <span className="font-medium text-foreground">Occupied</span>
          <span className="text-caption text-muted-foreground">
            {isPending ? "Saving..." : occupied ? "In use now" : "Free to use"}
          </span>
        </span>
        <Switch
          checked={occupied}
          onCheckedChange={setStatus}
          disabled={isPending}
        />
      </label>
      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setConfirmDelete(true)}
          disabled={isPending}
          aria-label={`Delete room ${roomNumber}`}
          className="text-destructive hover:text-destructive"
        >
          <Trash2 />
        </Button>
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete room ${roomNumber}?`}
        description="The room disappears from the classroom finder."
        consequences={["Its usage history is deleted too."]}
        irreversible
        confirmLabel="Delete room"
        tone="destructive"
        onConfirm={remove}
      />
    </div>
  );
}
