"use client";

import { CheckCircle2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  type RankJobSummary,
  recalculateRanks,
  syncBranchChanges,
} from "../actions";
import { callAction } from "./call-action";
import { InlineError, JobProgress, TILE } from "./job-ui";
import { useResultTools } from "./tools-context";

function useElapsed(running: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    setSeconds(0);
    const started = Date.now();
    const id = setInterval(
      () => setSeconds(Math.round((Date.now() - started) / 1000)),
      1000
    );
    return () => clearInterval(id);
  }, [running]);
  return seconds;
}

type JobState<T> =
  | { status: "idle" }
  | { status: "running" }
  | { status: "done"; data: T }
  | { status: "error"; error: string };

export function JobTile({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn(TILE, "flex flex-col gap-4 p-4")}>
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-card text-muted-foreground [&_svg]:size-4">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="text-body font-medium text-foreground">{title}</h3>
          <p className="text-caption text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function FactRows({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="flex flex-col divide-y divide-border text-body">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex items-baseline justify-between gap-3 py-1.5"
        >
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="font-medium tabular-nums text-foreground">
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const count = (n: number | null | undefined) =>
  typeof n === "number" ? n.toLocaleString("en-IN") : "N/A";

export function RecalculateRanksJob({ total }: { total: number | null }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<JobState<RankJobSummary>>({
    status: "idle",
  });
  const elapsed = useElapsed(state.status === "running");

  const run = async () => {
    setState({ status: "running" });
    toast.info("Rank recalculation started");
    const res = await callAction(recalculateRanks);
    if (!res.ok) toast.error("Rank recalculation failed");
    setState(
      res.ok
        ? { status: "done", data: res.data }
        : { status: "error", error: res.error }
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {state.status === "running" ? (
        <JobProgress
          done={0}
          total={null}
          label={`Recalculating, ${elapsed}s`}
        />
      ) : (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setOpen(true)}
        >
          <RefreshCw aria-hidden="true" />
          {state.status === "done" ? "Run again" : "Recalculate ranks"}
        </Button>
      )}
      {state.status === "done" && (
        <div className="flex flex-col gap-1">
          <FactRows
            rows={[
              { label: "Matched", value: count(state.data.matchedCount) },
              { label: "Changed", value: count(state.data.modifiedCount) },
              { label: "Failed", value: count(state.data.failedCount) },
            ]}
          />
          {state.data.timeTaken && (
            <p className="text-caption text-muted-foreground">
              {state.data.message}, took {state.data.timeTaken}.
            </p>
          )}
        </div>
      )}
      {state.status === "error" && <InlineError>{state.error}</InlineError>}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Recalculate every rank?"
        description="Ranks are rebuilt from each student's latest CGPI."
        consequences={[
          total === null
            ? "Rewrites college, batch, branch and class ranks on every record."
            : `Rewrites college, batch, branch and class ranks on all ${total.toLocaleString("en-IN")} records.`,
          "Students may see their rank change on the public results pages right away.",
          "Runs on the server and can't be cancelled once started.",
        ]}
        confirmLabel="Recalculate ranks"
        onConfirm={run}
      />
    </div>
  );
}

export function SyncBranchesJob() {
  const { reloadCounts } = useResultTools();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<JobState<{ timeTaken: string | null }>>({
    status: "idle",
  });
  const elapsed = useElapsed(state.status === "running");

  const run = async () => {
    setState({ status: "running" });
    toast.info("Branch sync started");
    const res = await callAction(syncBranchChanges);
    if (!res.ok) toast.error("Branch sync failed");
    setState(
      res.ok
        ? { status: "done", data: res.data }
        : { status: "error", error: res.error }
    );
    if (res.ok) reloadCounts();
  };

  return (
    <div className="flex flex-col gap-3">
      {state.status === "running" ? (
        <JobProgress done={0} total={null} label={`Syncing, ${elapsed}s`} />
      ) : (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setOpen(true)}
        >
          <RefreshCw aria-hidden="true" />
          {state.status === "done" ? "Run again" : "Sync branches"}
        </Button>
      )}
      {state.status === "done" && (
        <p
          role="status"
          className="flex items-center gap-2 text-body text-foreground"
        >
          <CheckCircle2
            className="size-4 shrink-0 text-success"
            aria-hidden="true"
          />
          Branches synced
          {state.data.timeTaken ? ` in ${state.data.timeTaken}` : ""}.
        </p>
      )}
      {state.status === "error" && <InlineError>{state.error}</InlineError>}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Sync branch changes?"
        description="Each record's branch is inferred from the course codes it has taken most."
        consequences={[
          "Overwrites the branch on any record whose courses point to a different department.",
          "Changes which branch list and branch rank a student appears in.",
          "Runs on the server and can't be cancelled once started.",
        ]}
        confirmLabel="Sync branches"
        onConfirm={run}
      />
    </div>
  );
}
