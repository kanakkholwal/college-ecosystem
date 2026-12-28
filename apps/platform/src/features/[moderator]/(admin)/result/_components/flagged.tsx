"use client";

import {
  CheckCircle2,
  Ellipsis,
  Loader2,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import { EmptyNote } from "@/components/application/dashboard/primitives";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { AbNormalResult } from "~/lib/server-apis/types";
import {
  deleteResultsBulk,
  deleteStoredResult,
  refreshResultsChunk,
  refreshStoredResult,
} from "../actions";
import { callAction } from "./call-action";
import { ConfirmDialog } from "./confirm-dialog";
import { AlertTile, ErrorTable, FRAME, JobProgress, TILE } from "./job-ui";
import { RecordMenu } from "./record-menu";
import { useResultTools } from "./tools-context";

const REFRESH_CHUNK = 16;

type BulkState =
  | { status: "idle" }
  | { status: "running"; kind: "refresh"; done: number; total: number }
  | { status: "running"; kind: "delete" }
  | {
      status: "done";
      kind: "refresh";
      sent: number;
      cancelled: boolean;
      stoppedBy: string | null;
      errors: { rollNo: string; error: string }[];
    }
  | { status: "done"; kind: "delete"; deleted: number }
  | { status: "error"; error: string };

export function FlaggedRecords({ records }: { records: AbNormalResult[] }) {
  const { lookUp, reloadCounts } = useResultTools();
  const [state, setState] = useState<BulkState>({ status: "idle" });
  const [confirm, setConfirm] = useState<"refresh" | "delete" | null>(null);
  const [busyRoll, setBusyRoll] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const rollNos = records.map((r) => r.rollNo);
  const running = state.status === "running";

  const refreshAll = async () => {
    cancelRef.current = false;
    const errors: { rollNo: string; error: string }[] = [];
    let sent = 0;
    let stoppedBy: string | null = null;
    setState({
      status: "running",
      kind: "refresh",
      done: 0,
      total: rollNos.length,
    });
    for (let i = 0; i < rollNos.length; i += REFRESH_CHUNK) {
      if (cancelRef.current) break;
      const chunk = rollNos.slice(i, i + REFRESH_CHUNK);
      const res = await callAction(() => refreshResultsChunk(chunk));
      // Every later chunk would fail the same way, so stop instead of burning through the list.
      if (!res.ok && res.outage) {
        stoppedBy = res.error;
        toast.error("Re-scrape stopped: a server is unreachable");
        break;
      }
      if (res.ok) {
        errors.push(...res.data.errors);
      } else {
        errors.push(...chunk.map((rollNo) => ({ rollNo, error: res.error })));
      }
      sent += chunk.length;
      setState({
        status: "running",
        kind: "refresh",
        done: sent,
        total: rollNos.length,
      });
    }
    setState({
      status: "done",
      kind: "refresh",
      sent,
      cancelled: cancelRef.current,
      stoppedBy,
      errors,
    });
    reloadCounts();
  };

  const deleteAll = async () => {
    setState({ status: "running", kind: "delete" });
    const res = await callAction(() => deleteResultsBulk(rollNos));
    setState(
      res.ok
        ? { status: "done", kind: "delete", deleted: res.data.deletedCount }
        : { status: "error", error: res.error }
    );
    if (res.ok) reloadCounts();
  };

  const rowAction = async (
    rollNo: string,
    run: () => Promise<{ ok: boolean; error?: string }>,
    success: string
  ) => {
    setBusyRoll(rollNo);
    const res = await run();
    setBusyRoll(null);
    if (res.ok) {
      toast.success(success);
      reloadCounts();
    } else toast.error(res.error ?? "Something went wrong");
  };

  return (
    <div className={cn(FRAME, "flex flex-col gap-1")}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 pb-2">
        <h3 className="flex items-center gap-2 text-body-lg font-medium text-foreground">
          Partial records
          <span className="inline-flex h-6 items-center rounded-full bg-muted px-2 text-caption font-medium tabular-nums text-foreground">
            {records.length.toLocaleString("en-IN")}
            <span className="sr-only"> flagged</span>
          </span>
        </h3>
        {running && state.kind === "refresh" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              cancelRef.current = true;
              toast.info("Stopping after the current batch");
            }}
          >
            Cancel
          </Button>
        ) : (
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={running || records.length === 0}
              onClick={() => setConfirm("refresh")}
            >
              <RefreshCw aria-hidden="true" />
              Re-scrape all
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={running || records.length === 0}
                    aria-label="More actions for flagged records"
                  />
                }
              >
                <Ellipsis aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuItem
                  destructive
                  onClick={() => setConfirm("delete")}
                >
                  <Trash2 aria-hidden="true" />
                  Delete all flagged
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      <div aria-live="polite" className="flex flex-col gap-1 empty:hidden">
        {state.status === "running" && state.kind === "refresh" && (
          <div className={cn(TILE, "p-4")}>
            <JobProgress
              done={state.done}
              total={state.total}
              label="Re-scraping flagged records"
            />
          </div>
        )}
        {state.status === "running" && state.kind === "delete" && (
          <div className={cn(TILE, "p-4")}>
            <JobProgress
              done={0}
              total={null}
              label="Deleting flagged records"
            />
          </div>
        )}
        {state.status === "error" && (
          <AlertTile title="That didn't go through">{state.error}</AlertTile>
        )}
        {state.status === "done" && state.kind === "delete" && (
          <AlertTile
            tone="success"
            title={`Deleted ${state.deleted.toLocaleString("en-IN")} records`}
          >
            Recalculate ranks to close the gaps.
          </AlertTile>
        )}
        {state.status === "done" &&
          state.kind === "refresh" &&
          (state.stoppedBy ? (
            <AlertTile
              title={`Stopped after ${state.sent.toLocaleString("en-IN")} of ${rollNos.length.toLocaleString("en-IN")} records`}
            >
              {state.stoppedBy}
            </AlertTile>
          ) : (
            <AlertTile
              tone="success"
              title={`${state.cancelled ? "Stopped after" : "Sent"} ${state.sent.toLocaleString("en-IN")} records to the scraper`}
            >
              The list below now shows what is still flagged.
            </AlertTile>
          ))}
        {state.status === "done" &&
          state.kind === "refresh" &&
          state.errors.length > 0 && (
            <ErrorTable errors={state.errors} noun="record" />
          )}
      </div>

      {records.length === 0 ? (
        <div className={TILE}>
          <EmptyNote
            className="bg-transparent"
            icon={<CheckCircle2 aria-hidden="true" />}
            title="Nothing needs attention"
            description="Every record's semester count is close to the average for its programme and batch."
          />
        </div>
      ) : (
        <ul
          aria-label="Flagged records"
          className={cn(
            TILE,
            "max-h-[28rem] divide-y divide-border overflow-y-auto"
          )}
        >
          {records.map((record) => (
            <li key={record._id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  className="block max-w-full truncate rounded-sm text-left text-body font-medium text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => lookUp(record.rollNo)}
                >
                  {record.name}
                </button>
                <p className="flex flex-wrap gap-x-3 text-caption text-muted-foreground">
                  <span className="font-mono text-foreground">
                    {record.rollNo}
                  </span>
                  <span>
                    {record.programme}, batch {record.batch}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-2 text-caption font-medium tabular-nums text-foreground">
                  <TriangleAlert
                    className="size-3.5 text-warning"
                    aria-hidden="true"
                  />
                  {record.semesterCount} sem
                </span>
                <span className="text-caption tabular-nums text-muted-foreground">
                  avg {record.avgSemesterCount.toFixed(1)}
                </span>
              </div>
              {busyRoll === record.rollNo ? (
                <span className="grid size-8 shrink-0 place-items-center">
                  <Loader2
                    className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none"
                    aria-label={`Working on ${record.rollNo}`}
                  />
                </span>
              ) : (
                <RecordMenu
                  rollNo={record.rollNo}
                  disabled={running || busyRoll !== null}
                  onLookUp={() => lookUp(record.rollNo)}
                  onRefresh={() =>
                    rowAction(
                      record.rollNo,
                      () =>
                        callAction(() => refreshStoredResult(record.rollNo)),
                      `${record.rollNo} refreshed`
                    )
                  }
                  onDelete={() =>
                    rowAction(
                      record.rollNo,
                      () => callAction(() => deleteStoredResult(record.rollNo)),
                      `${record.rollNo} deleted`
                    )
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={confirm === "refresh"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Re-scrape ${records.length} flagged records?`}
        description={`Each record is fetched again from the college site, ${REFRESH_CHUNK} at a time.`}
        consequences={[
          "Replaces the stored semesters of each record with the college site's copy.",
          "Sends one request per record to the college site; this can take several minutes.",
          "You can cancel between batches; records already sent stay updated.",
        ]}
        confirmLabel="Start re-scrape"
        onConfirm={refreshAll}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(open) => !open && setConfirm(null)}
        tone="destructive"
        title={`Delete ${records.length} flagged records?`}
        description="Exactly the records listed here are removed permanently."
        consequences={[
          `Removes ${records.length} stored results and their public pages.`,
          "Ranks keep their gaps until you recalculate them.",
          "Records can only come back by scraping them again.",
        ]}
        requireText={`delete ${records.length}`}
        confirmLabel="Delete records"
        onConfirm={deleteAll}
      />
    </div>
  );
}

export function FlaggedSkeleton() {
  return (
    <div className={cn(FRAME, "flex flex-col gap-1")}>
      <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-8 w-28 rounded-md" />
      </div>
      <div className={cn(TILE, "divide-y divide-border")}>
        {Array.from({ length: 4 }, (_, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
            key={i}
            className="flex items-center gap-3 px-4 py-3"
          >
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-56 max-w-full" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="size-8 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
