"use client";

import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/common/responsive-dialog";
import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { deleteAnnouncement } from "~/actions/common.announcement";
import { callAction } from "~/lib/call-action";

export default function DeleteButton({
  announcementId,
}: {
  announcementId: string;
}) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    const toastId = toast.loading("Deleting announcement...");
    const res = await callAction(() => deleteAnnouncement(announcementId));
    setDeleting(false);
    if (res.ok) toast.success("Announcement deleted", { id: toastId });
    else toast.error(res.error, { id: toastId });
  };

  return (
    <ResponsiveDialog
      title="Delete this announcement?"
      description="It's removed for everyone. This can't be undone."
      btnProps={{
        variant: "ghost",
        size: "icon-sm",
        "aria-label": "Delete announcement",
        className: "shrink-0 text-muted-foreground hover:text-destructive",
        children: <Trash2 />,
      }}
    >
      <Button
        className="w-full"
        variant="destructive"
        disabled={deleting}
        onClick={handleDelete}
      >
        {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
        {deleting ? "Deleting..." : "Delete announcement"}
      </Button>
    </ResponsiveDialog>
  );
}
