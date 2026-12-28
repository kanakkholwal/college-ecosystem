"use client";

import { toast } from "@/components/ui/toast";

export function undoToast(message: string, onUndo: () => void) {
  toast(message, {
    duration: 6000,
    action: { label: "Undo", onClick: onUndo },
  });
}
