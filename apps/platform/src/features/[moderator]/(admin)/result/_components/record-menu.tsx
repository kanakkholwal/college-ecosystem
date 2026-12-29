"use client";

import {
  ArrowUpRight,
  Ellipsis,
  Mail,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useResultTools } from "./tools-context";

/** Per-record actions; delete always goes through a typed confirmation. */
export function RecordMenu({
  rollNo,
  disabled = false,
  onLookUp,
  onRefresh,
  onDelete,
}: {
  rollNo: string;
  disabled?: boolean;
  onLookUp?: () => void;
  onRefresh: () => void;
  onDelete: () => void;
}) {
  const { mailTo } = useResultTools();
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={disabled}
              aria-label={`Actions for ${rollNo}`}
            />
          }
        >
          <Ellipsis aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          {onLookUp && (
            <DropdownMenuItem onClick={onLookUp}>
              <Search aria-hidden="true" />
              Open in lookup
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={onRefresh}>
            <RefreshCw aria-hidden="true" />
            Refresh from site
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => mailTo(rollNo)}>
            <Mail aria-hidden="true" />
            Add to result email
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <a
                href={`/results/${encodeURIComponent(rollNo)}`}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <ArrowUpRight aria-hidden="true" />
            Public page
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem destructive onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden="true" />
            Delete record
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        tone="destructive"
        title={`Delete ${rollNo}?`}
        description="The stored result is removed permanently."
        consequences={[
          "The public result page for this roll number stops working.",
          "Every other student's rank stays as it is until ranks are recalculated.",
          "You can bring the record back with Fetch and save, if the college site still has it.",
        ]}
        requireText={rollNo}
        confirmLabel="Delete record"
        onConfirm={onDelete}
      />
    </>
  );
}
