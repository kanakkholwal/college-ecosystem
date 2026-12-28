"use client";

import { formatDistanceToNow } from "date-fns";
import { type ErrorEvent, EventSource } from "eventsource";
import {
  CheckCircle2,
  CircleSlash,
  Clock,
  Ellipsis,
  History,
  Loader2,
  Play,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import { EmptyNote } from "@/components/application/dashboard/primitives";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ControlledResponsiveDialog } from "@/components/common/responsive-dialog";
import { cn } from "@/lib/utils";
import { callAction } from "../_components/call-action";
import { ConfirmDialog } from "../_components/confirm-dialog";
import {
  AlertTile,
  CountTile,
  ErrorTable,
  FRAME,
  JobProgress,
  StatStrip,
  StatusPill,
  Stepper,
  TILE,
} from "../_components/job-ui";
import { clearScrapeTasks, deleteScrapeTask, listScrapeTasks } from "./actions";
import {
  EVENTS,
  LIST_LABELS,
  LIST_OPTIONS,
  LIST_TYPE,
  type ListType,
  TASK_STATUS,
  type TaskData,
} from "./types";

const SSE_PATH = "/api/admin/results/scrape-sse";
// The server emits task_status once per batch of 5 scrapes; keep-alive comments aren't visible to EventSource.
const SILENCE_LIMIT_MS = 90_000;
const MAX_RECONNECTS = 3;
const STEPS = [
  { label: "Configure", hint: "Pick who to scrape" },
  { label: "Run", hint: "Live progress" },
  { label: "Review", hint: "Results and failures" },
];

type Phase = "configure" | "running" | "summary";
type RunMode = "start" | "resume" | "retry";
type Outcome =
  | { kind: "completed" }
  | { kind: "stopped" }
  | { kind: "lost"; message: string }
  | { kind: "failed"; message: string };

type Baseline = { processed: number; total: number | null };
type RunStart = { at: number; processed: number };

function failuresOf(task: TaskData) {
  const reasons = new Map(
    (task.data ?? []).map((row) => [row.roll_no, row.reason])
  );
  const rolls = task.failedRollNos?.length
    ? task.failedRollNos
    : (task.data ?? []).map((row) => row.roll_no);
  return rolls.map((rollNo) => ({
    rollNo,
    error: reasons.get(rollNo) ?? "No reason recorded",
  }));
}

function listLabel(value: string) {
  return LIST_LABELS[value] ?? value.replaceAll("_", " ");
}

function isListType(value: string | undefined): value is ListType {
  return LIST_OPTIONS.some((option) => option.value === value);
}

const started = (task: TaskData) =>
  formatDistanceToNow(new Date(task.startTime), { addSuffix: true });

export function ScrapeConsole({
  initialTasks,
  historyError,
  estimates,
  initialList,
}: {
  initialTasks: TaskData[];
  historyError: string | null;
  estimates: Record<string, number | null>;
  /** From `?list=`, so a link can open the console on a list. */
  initialList?: string;
}) {
  const esRef = useRef<EventSource | null>(null);
  const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptsRef = useRef(0);
  const taskRef = useRef<TaskData | null>(null);

  const [phase, setPhase] = useState<Phase>("configure");
  const [listType, setListType] = useState<ListType>(
    isListType(initialList) ? initialList : LIST_TYPE.BACKLOG
  );
  const [mode, setMode] = useState<RunMode>("start");
  const [task, setTask] = useState<TaskData | null>(null);
  const [baseline, setBaseline] = useState<Baseline>({
    processed: 0,
    total: null,
  });
  const [reconnecting, setReconnecting] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [history, setHistory] = useState(initialTasks);
  const [historyNote, setHistoryNote] = useState(historyError);
  const [confirm, setConfirm] = useState<
    | { kind: "resume" | "retry"; task: TaskData }
    | { kind: "delete"; task: TaskData }
    | { kind: "clear" }
    | null
  >(null);
  const [failuresFor, setFailuresFor] = useState<TaskData | null>(null);
  const [runStart, setRunStart] = useState<RunStart | null>(null);

  const running = phase === "running";

  const clearTimers = useCallback(() => {
    if (watchdogRef.current) clearTimeout(watchdogRef.current);
    if (reconnectRef.current) clearTimeout(reconnectRef.current);
    watchdogRef.current = null;
    reconnectRef.current = null;
  }, []);

  const closeStream = useCallback(() => {
    clearTimers();
    esRef.current?.close();
    esRef.current = null;
  }, [clearTimers]);

  const reloadHistory = useCallback(async () => {
    const res = await callAction(listScrapeTasks);
    if (!res.ok) {
      setHistoryNote(`Couldn't refresh the history. ${res.error}`);
      return;
    }
    const tasks = res.data;
    setHistory(tasks);
    setHistoryNote(null);
    const mine = taskRef.current?._id
      ? tasks.find((t) => t._id === taskRef.current?._id)
      : undefined;
    if (mine) {
      taskRef.current = mine;
      setTask(mine);
    }
  }, []);

  const finish = useCallback(
    (next: Outcome) => {
      closeStream();
      setReconnecting(null);
      setOutcome(next);
      setPhase("summary");
      // The server writes the final status on disconnect, a moment after the stream closes.
      setTimeout(reloadHistory, 1500);
    },
    [closeStream, reloadHistory]
  );

  const openRef = useRef<
    (action: string, list: string, resumeId?: string) => void
  >(() => {});

  const onTransportLost = useCallback(
    (message: string, code?: number) => {
      closeStream();
      const id = taskRef.current?._id;
      if (id && code !== 429 && attemptsRef.current < MAX_RECONNECTS) {
        attemptsRef.current += 1;
        setReconnecting(attemptsRef.current);
        reconnectRef.current = setTimeout(
          () =>
            openRef.current(
              EVENTS.TASK_PAUSED_RESUME,
              taskRef.current?.list_type ?? LIST_TYPE.BACKLOG,
              id
            ),
          3000 * attemptsRef.current
        );
        return;
      }
      finish({ kind: "lost", message });
    },
    [closeStream, finish]
  );

  const armWatchdog = useCallback(() => {
    if (watchdogRef.current) clearTimeout(watchdogRef.current);
    watchdogRef.current = setTimeout(
      () => onTransportLost("No progress from the server for 90 seconds."),
      SILENCE_LIMIT_MS
    );
  }, [onTransportLost]);

  const open = useCallback(
    (action: string, list: string, resumeId?: string) => {
      closeStream();
      const url = new URL(SSE_PATH, window.location.origin);
      url.searchParams.set("list_type", list);
      url.searchParams.set("action", action);
      if (resumeId) url.searchParams.set("task_resume_id", resumeId);

      // Same-origin proxy: the session cookie authorizes it, and the server identity stays server-side.
      const es = new EventSource(url.toString());
      esRef.current = es;
      armWatchdog();

      es.addEventListener("task_status", (event) => {
        if (esRef.current !== es) return;
        armWatchdog();
        attemptsRef.current = 0;
        setReconnecting(null);
        try {
          const payload = JSON.parse((event as MessageEvent).data)?.data;
          if (!payload) return;
          const merged = { ...(taskRef.current ?? {}), ...payload } as TaskData;
          taskRef.current = merged;
          setTask(merged);
          if (merged.status === TASK_STATUS.COMPLETED) {
            toast.success("Scraping finished");
            finish({ kind: "completed" });
          } else if (merged.status === TASK_STATUS.CANCELLED) {
            finish({ kind: "stopped" });
          }
        } catch {
          // A malformed frame is skipped; the next batch update carries full state.
        }
      });

      es.addEventListener("error", (event) => {
        if (esRef.current !== es) return;
        const data = (event as MessageEvent).data;
        if (typeof data === "string" && data) {
          let message = "The server stopped the task.";
          try {
            message = JSON.parse(data)?.error || message;
          } catch {}
          finish({ kind: "failed", message });
          return;
        }
        // Close before the library auto-reconnects: a replayed start URL would create a second task.
        const err = event as ErrorEvent;
        onTransportLost(
          err.code === 429
            ? "The server refused a new stream: another scrape is open in one of your tabs, or the scrape rate limit was hit. Close other tabs, wait a few minutes, then resume."
            : err.message || "Lost the connection to the server.",
          err.code
        );
      });
    },
    [armWatchdog, closeStream, finish, onTransportLost]
  );
  openRef.current = open;

  useEffect(() => closeStream, [closeStream]);

  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  const begin = (runMode: RunMode, source: TaskData | null, list: string) => {
    attemptsRef.current = 0;
    taskRef.current = source;
    setTask(source);
    setMode(runMode);
    setOutcome(null);
    setBaseline(
      runMode === "retry" && source
        ? { processed: source.processed, total: source.failedRollNos.length }
        : { processed: 0, total: null }
    );
    setRunStart({
      at: Date.now(),
      processed: runMode === "resume" ? (source?.processed ?? 0) : 0,
    });
    setPhase("running");
    toast.info(
      runMode === "start" ? "Building the queue" : "Reconnecting to the task"
    );
    if (runMode === "start") open(EVENTS.STREAM_SCRAPING, list);
    else
      open(
        runMode === "resume"
          ? EVENTS.TASK_PAUSED_RESUME
          : EVENTS.TASK_RETRY_FAILED,
        list,
        source?._id
      );
  };

  const stop = () => {
    closeStream();
    toast.info("Stopping. Remaining roll numbers stay queued for resume.");
    finish({ kind: "stopped" });
  };

  const stepIndex = { configure: 0, running: 1, summary: 2 }[phase];
  const selected = LIST_OPTIONS.find((o) => o.value === listType);
  const estimate = estimates[listType];
  const resumable = history.find(
    (t) =>
      t.list_type === listType &&
      t.status !== TASK_STATUS.COMPLETED &&
      (t.queue?.length ?? 0) > 0
  );

  return (
    <div className="flex flex-col gap-10">
      <section aria-label="Scrape task" className="flex flex-col gap-6">
        <Stepper steps={STEPS} current={stepIndex} label="Scrape steps" />

        {phase === "configure" && selected && (
          <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="mb-3 text-subheading font-medium text-foreground">
                Which students should be scraped?
              </legend>
              <div className={cn(FRAME, "flex flex-col gap-1")}>
                {LIST_OPTIONS.map((option) => {
                  const count = estimates[option.value];
                  const active = listType === option.value;
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl px-4 py-3 transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring",
                        active ? TILE : "hover:bg-muted"
                      )}
                    >
                      <input
                        type="radio"
                        name="list_type"
                        value={option.value}
                        checked={active}
                        onChange={() => setListType(option.value)}
                        className="mt-1 size-4 accent-(--primary)"
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="text-body font-medium text-foreground">
                            {option.label}
                          </span>
                          <span className="text-caption tabular-nums text-muted-foreground">
                            {typeof count === "number"
                              ? `${count.toLocaleString("en-IN")} records`
                              : "Count known after start"}
                          </span>
                        </span>
                        <span className="text-body text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <aside
              aria-labelledby="scrape-ready-heading"
              className="flex flex-col gap-4 @5xl:sticky @5xl:top-4"
            >
              <div className={cn(FRAME, "flex flex-col gap-1")}>
                <h2
                  id="scrape-ready-heading"
                  className="px-4 pt-3 pb-2 text-body-lg font-medium text-foreground"
                >
                  {selected.label}
                </h2>
                <dl
                  className={cn(
                    TILE,
                    "flex flex-col divide-y divide-border px-4 py-1 text-body"
                  )}
                >
                  <FactRow
                    label="Roll numbers"
                    value={
                      typeof estimate === "number"
                        ? estimate.toLocaleString("en-IN")
                        : "Known after start"
                    }
                  />
                  <FactRow label="In parallel" value="5" />
                  <FactRow label="Writes to" value="Stored results" />
                </dl>
                <ul className="flex list-disc flex-col gap-1.5 px-4 pt-2 pb-3 pl-8 text-caption text-muted-foreground">
                  <li>
                    Each record found on the college site has its semesters
                    replaced; new roll numbers are created.
                  </li>
                  <li>
                    Keep this page open. Closing it or pressing Stop pauses the
                    task; you can resume it from the history.
                  </li>
                  <li>Ranks are not recalculated automatically afterwards.</li>
                </ul>
              </div>
              {estimate === 0 && (
                <AlertTile title="Nothing to scrape">
                  No records match this list right now, so the server will
                  refuse to start.
                </AlertTile>
              )}
              {resumable && (
                <AlertTile
                  tone="info"
                  icon={History}
                  title="A stopped task can pick up instead"
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        begin("resume", resumable, resumable.list_type)
                      }
                    >
                      <Play aria-hidden="true" />
                      Resume it
                    </Button>
                  }
                >
                  {resumable.queue.length.toLocaleString("en-IN")} roll numbers
                  are still queued for this list.
                </AlertTile>
              )}
              <Button
                variant="default"
                size="lg"
                className="w-full"
                disabled={estimate === 0}
                onClick={() => begin("start", null, listType)}
              >
                <Play aria-hidden="true" />
                Start scraping
              </Button>
            </aside>
          </div>
        )}

        {phase === "running" && (
          <RunView
            task={task}
            mode={mode}
            baseline={baseline}
            runStart={runStart}
            reconnecting={reconnecting}
            onStop={stop}
          />
        )}

        {phase === "summary" && outcome && (
          <SummaryView
            task={task}
            outcome={outcome}
            onResume={(t) => begin("resume", t, t.list_type)}
            onRetry={(t) => begin("retry", t, t.list_type)}
            onNew={() => {
              taskRef.current = null;
              setTask(null);
              setOutcome(null);
              setPhase("configure");
            }}
          />
        )}
      </section>

      <section
        aria-labelledby="history-heading"
        className={cn(FRAME, "flex flex-col gap-1")}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 pb-2">
          <div className="min-w-0">
            <h2
              id="history-heading"
              className="flex items-center gap-2 text-body-lg font-medium text-foreground"
            >
              History
              {history.length > 0 && (
                <span className="inline-flex h-6 items-center rounded-full bg-muted px-2 text-caption font-medium tabular-nums">
                  {history.length}
                </span>
              )}
            </h2>
            <p className="text-caption text-muted-foreground">
              The 20 most recent tasks. Stopped tasks can be resumed.
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={history.length === 0 || running}
            onClick={() => setConfirm({ kind: "clear" })}
          >
            <Trash2 aria-hidden="true" />
            Clear history
          </Button>
        </div>
        {historyNote && (
          <AlertTile title="History may be out of date">
            {historyNote}
          </AlertTile>
        )}
        <div className={TILE}>
          {history.length === 0 ? (
            <EmptyNote
              className="bg-transparent"
              icon={<History aria-hidden="true" />}
              title="No scrape tasks yet"
              description="Tasks you start above are logged here with their failures."
            />
          ) : (
            <HistoryTable
              tasks={history}
              disabled={running}
              onResume={(t) => setConfirm({ kind: "resume", task: t })}
              onRetry={(t) => setConfirm({ kind: "retry", task: t })}
              onDelete={(t) => setConfirm({ kind: "delete", task: t })}
              onShowFailures={setFailuresFor}
            />
          )}
        </div>
      </section>

      <ControlledResponsiveDialog
        open={failuresFor !== null}
        onOpenChange={(o) => !o && setFailuresFor(null)}
        title="Failed roll numbers"
        description={
          failuresFor
            ? `${listLabel(failuresFor.list_type)}, started ${started(failuresFor)}`
            : undefined
        }
        className="sm:max-w-2xl"
      >
        {failuresFor && (
          <ErrorTable errors={failuresOf(failuresFor)} noun="roll number" />
        )}
      </ControlledResponsiveDialog>

      <ConfirmDialog
        open={confirm?.kind === "resume" || confirm?.kind === "retry"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={
          confirm?.kind === "retry"
            ? "Retry failed roll numbers?"
            : "Resume this task?"
        }
        description={
          confirm && "task" in confirm
            ? `${listLabel(confirm.task.list_type)}, started ${started(confirm.task)}.`
            : ""
        }
        consequences={
          confirm && "task" in confirm
            ? confirm.kind === "retry"
              ? [
                  `Scrapes ${confirm.task.failedRollNos.length.toLocaleString("en-IN")} roll numbers that failed last time.`,
                  "Their previous failure reasons are cleared from the log.",
                ]
              : [
                  `Scrapes the ${(confirm.task.queue?.length ?? 0).toLocaleString("en-IN")} roll numbers still queued.`,
                  "Keep this page open until it finishes, or stop it again.",
                ]
            : []
        }
        confirmLabel={confirm?.kind === "retry" ? "Retry failed" : "Resume"}
        onConfirm={() => {
          if (confirm && "task" in confirm && confirm.kind !== "delete") {
            begin(confirm.kind, confirm.task, confirm.task.list_type);
          }
        }}
      />
      <ConfirmDialog
        open={confirm?.kind === "delete"}
        onOpenChange={(o) => !o && setConfirm(null)}
        tone="destructive"
        title="Delete this task log?"
        description="Only the log is removed; scraped results stay."
        consequences={[
          "Its failure reasons and remaining queue are lost.",
          "A stopped task can no longer be resumed.",
        ]}
        confirmLabel="Delete log"
        onConfirm={async () => {
          if (confirm?.kind !== "delete") return;
          const id = confirm.task._id;
          const res = await callAction(() => deleteScrapeTask(id));
          if (res.ok) {
            setHistory((prev) => prev.filter((t) => t._id !== id));
            toast.success("Task log deleted");
          } else toast.error(res.error);
        }}
      />
      <ConfirmDialog
        open={confirm?.kind === "clear"}
        onOpenChange={(o) => !o && setConfirm(null)}
        tone="destructive"
        title="Clear all scrape history?"
        description="Every task log is removed; scraped results stay."
        consequences={[
          `Deletes ${history.length} task logs and their failure reasons.`,
          "Stopped tasks can no longer be resumed.",
        ]}
        requireText="clear"
        confirmLabel="Clear history"
        onConfirm={async () => {
          const res = await callAction(clearScrapeTasks);
          if (res.ok) {
            setHistory([]);
            toast.success("History cleared");
          } else toast.error(res.error);
        }}
      />
    </div>
  );
}

function FactRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium tabular-nums text-foreground">
        {value}
      </dd>
    </div>
  );
}

function useNow(running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return now;
}

function RunView({
  task,
  mode,
  baseline,
  runStart,
  reconnecting,
  onStop,
}: {
  task: TaskData | null;
  mode: RunMode;
  baseline: Baseline;
  runStart: RunStart | null;
  reconnecting: number | null;
  onStop: () => void;
}) {
  const now = useNow(true);
  const total = mode === "retry" ? baseline.total : task?.processable || null;
  const done = task
    ? Math.max(0, task.processed - (mode === "retry" ? baseline.processed : 0))
    : 0;
  const remaining =
    total !== null ? Math.max(0, total - done) : (task?.queue?.length ?? 0);
  const label = reconnecting
    ? `Reconnecting, attempt ${reconnecting} of ${MAX_RECONNECTS}`
    : !task
      ? "Building the queue"
      : mode === "retry"
        ? "Retrying failed roll numbers"
        : `Scraping ${listLabel(task.list_type)}`;

  // A resume counts from where the task stood, so the rate reflects this run only.
  const minutes = runStart ? (now - runStart.at) / 60_000 : 0;
  const doneThisRun = runStart
    ? Math.max(0, (task?.processed ?? 0) - runStart.processed)
    : 0;
  const perMinute =
    mode !== "retry" && minutes > 0.1 && doneThisRun > 0
      ? doneThisRun / minutes
      : mode === "retry" && minutes > 0.1 && done > 0
        ? done / minutes
        : null;
  const eta =
    perMinute && remaining > 0 ? Math.ceil(remaining / perMinute) : null;

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-subheading font-medium text-foreground">
            <Loader2
              className="size-5 animate-spin text-primary motion-reduce:animate-none"
              aria-hidden="true"
            />
            {label}
          </h2>
          <p className="font-mono text-caption text-muted-foreground">
            {task?._id ? `Task ${task._id}` : "Waiting for the server"}
          </p>
        </div>
        <Button variant="outline" onClick={onStop}>
          Stop
        </Button>
      </div>
      {reconnecting !== null && (
        <AlertTile tone="warning" title="The stream dropped">
          Reconnecting to the same task, attempt {reconnecting} of{" "}
          {MAX_RECONNECTS}. Nothing is scraped twice.
        </AlertTile>
      )}
      <div className={cn(FRAME, "flex flex-col gap-1")}>
        <div className="rounded-xl bg-background p-4 dark:bg-popover">
          <JobProgress
            done={done}
            total={total}
            label="Roll numbers processed"
          />
        </div>
        <dl
          aria-label="Live counts"
          className="grid grid-cols-2 gap-1 @xl:grid-cols-4"
        >
          <CountTile
            label="Done"
            value={done}
            hint={`${(task?.success ?? 0).toLocaleString("en-IN")} succeeded`}
          />
          <CountTile
            label="Failed"
            value={task?.failed ?? 0}
            tone={(task?.failed ?? 0) > 0 ? "destructive" : "neutral"}
            hint="Reasons in the review"
          />
          <CountTile label="Remaining" value={remaining} hint="In the queue" />
          <CountTile
            label="Rate"
            value={perMinute ? `${perMinute.toFixed(1)}/min` : "Measuring"}
            hint={eta ? `About ${eta} min left` : "Roll numbers per minute"}
          />
        </dl>
      </div>
      <p className="text-caption text-muted-foreground">
        Counts update after every 5 roll numbers.
      </p>
    </div>
  );
}

function SummaryView({
  task,
  outcome,
  onResume,
  onRetry,
  onNew,
}: {
  task: TaskData | null;
  outcome: Outcome;
  onResume: (task: TaskData) => void;
  onRetry: (task: TaskData) => void;
  onNew: () => void;
}) {
  const failures = task ? failuresOf(task) : [];
  const queued = task?.queue?.length ?? 0;
  const title = {
    completed: "Scraping finished",
    stopped: "Task stopped",
    lost: "Connection lost",
    failed: "The server stopped the task",
  }[outcome.kind];
  const tone =
    outcome.kind === "completed"
      ? "success"
      : outcome.kind === "stopped"
        ? "neutral"
        : "destructive";

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      <AlertTile
        tone={tone}
        icon={
          outcome.kind === "completed"
            ? CheckCircle2
            : outcome.kind === "stopped"
              ? CircleSlash
              : XCircle
        }
        title={title}
      >
        {"message" in outcome && <p>{outcome.message}</p>}
        {outcome.kind !== "completed" && queued > 0 && (
          <p>{queued.toLocaleString("en-IN")} roll numbers are still queued.</p>
        )}
        {outcome.kind === "completed" && (
          <p>
            Recalculate ranks on the results page when you are done scraping.
          </p>
        )}
      </AlertTile>
      {task && (
        <StatStrip label="Task totals">
          <CountTile label="Planned" value={task.processable} />
          <CountTile label="Processed" value={task.processed} />
          <CountTile label="Succeeded" value={task.success} tone="success" />
          <CountTile
            label="Failed"
            value={task.failed}
            tone={task.failed > 0 ? "destructive" : "neutral"}
          />
        </StatStrip>
      )}
      {failures.length > 0 && (
        <ErrorTable errors={failures} noun="roll number" />
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onNew}>
          Start another task
        </Button>
        {task?._id && failures.length > 0 && (
          <Button
            variant={outcome.kind === "completed" ? "default" : "outline"}
            onClick={() => onRetry(task)}
          >
            <RefreshCw aria-hidden="true" />
            Retry {failures.length} failed
          </Button>
        )}
        {task?._id && outcome.kind !== "completed" && queued > 0 && (
          <Button variant="default" onClick={() => onResume(task)}>
            <Play aria-hidden="true" />
            Resume
          </Button>
        )}
      </div>
    </div>
  );
}

const STATUS_META: Record<
  string,
  { label: string; Icon: typeof Clock; tone: string; spin?: boolean }
> = {
  [TASK_STATUS.COMPLETED]: {
    label: "Completed",
    Icon: CheckCircle2,
    tone: "text-success",
  },
  [TASK_STATUS.SCRAPING]: {
    label: "Running",
    Icon: Loader2,
    tone: "text-primary",
    spin: true,
  },
  [TASK_STATUS.CANCELLED]: {
    label: "Stopped",
    Icon: CircleSlash,
    tone: "text-muted-foreground",
  },
  [TASK_STATUS.FAILED]: {
    label: "Failed",
    Icon: XCircle,
    tone: "text-destructive",
  },
};

function TaskStatus({ status }: { status: string }) {
  const meta = STATUS_META[status] ?? {
    label: status.replaceAll("_", " "),
    Icon: Clock,
    tone: "text-muted-foreground",
  };
  return (
    <StatusPill
      label={meta.label}
      Icon={meta.Icon}
      tone={meta.tone}
      spin={meta.spin}
    />
  );
}

type HistoryProps = {
  tasks: TaskData[];
  disabled: boolean;
  onResume: (task: TaskData) => void;
  onRetry: (task: TaskData) => void;
  onDelete: (task: TaskData) => void;
  onShowFailures: (task: TaskData) => void;
};

function TaskMenu({
  task,
  disabled,
  onResume,
  onRetry,
  onDelete,
}: Omit<HistoryProps, "tasks" | "onShowFailures"> & { task: TaskData }) {
  const queued = task.queue?.length ?? 0;
  const canResume = task.status !== TASK_STATUS.COMPLETED && queued > 0;
  const canRetry = (task.failedRollNos?.length ?? 0) > 0;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={disabled}
            aria-label="Task actions"
          />
        }
      >
        <Ellipsis aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {canResume && (
          <DropdownMenuItem onClick={() => onResume(task)}>
            <Play aria-hidden="true" />
            Resume ({queued.toLocaleString("en-IN")} queued)
          </DropdownMenuItem>
        )}
        {canRetry && (
          <DropdownMenuItem onClick={() => onRetry(task)}>
            <RefreshCw aria-hidden="true" />
            Retry failed
          </DropdownMenuItem>
        )}
        {(canResume || canRetry) && <DropdownMenuSeparator />}
        <DropdownMenuItem destructive onClick={() => onDelete(task)}>
          <Trash2 aria-hidden="true" />
          Delete log
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function FailedCount({
  task,
  onShowFailures,
}: {
  task: TaskData;
  onShowFailures: (task: TaskData) => void;
}) {
  if (task.failed === 0)
    return <span className="text-muted-foreground">0</span>;
  return (
    <button
      type="button"
      className="rounded-sm font-medium text-destructive underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => onShowFailures(task)}
    >
      {task.failed.toLocaleString("en-IN")}
      <span className="sr-only">, show failed roll numbers</span>
    </button>
  );
}

const TH = "h-10 px-4 text-left text-caption font-medium text-muted-foreground";

function HistoryTable({ tasks, onShowFailures, ...menu }: HistoryProps) {
  return (
    <>
      <table className="hidden w-full text-body @2xl:table">
        <caption className="sr-only">Scrape task history</caption>
        <thead>
          <tr>
            <th scope="col" className={TH}>
              Started
            </th>
            <th scope="col" className={TH}>
              List
            </th>
            <th scope="col" className={TH}>
              Status
            </th>
            <th scope="col" className={cn(TH, "text-right")}>
              Processed
            </th>
            <th scope="col" className={cn(TH, "text-right")}>
              Failed
            </th>
            <th scope="col" className={TH}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {tasks.map((task) => (
            <tr key={task._id}>
              <td className="px-4 py-3 text-foreground">{started(task)}</td>
              <td className="px-4 py-3 text-foreground">
                {listLabel(task.list_type)}
              </td>
              <td className="px-4 py-3">
                <TaskStatus status={task.status} />
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-foreground">
                {task.processed.toLocaleString("en-IN")}
                <span className="text-muted-foreground">
                  {" "}
                  / {task.processable.toLocaleString("en-IN")}
                </span>
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                <FailedCount task={task} onShowFailures={onShowFailures} />
              </td>
              <td className="w-12 px-2 py-3 text-right">
                <TaskMenu task={task} {...menu} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul
        aria-label="Scrape task history"
        className="divide-y divide-border @2xl:hidden"
      >
        {tasks.map((task) => (
          <li key={task._id} className="flex items-start gap-3 px-4 py-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-body font-medium text-foreground">
                  {listLabel(task.list_type)}
                </span>
                <TaskStatus status={task.status} />
              </div>
              <p className="flex flex-wrap gap-x-3 text-caption tabular-nums text-muted-foreground">
                <span>{started(task)}</span>
                <span>
                  {task.processed.toLocaleString("en-IN")} /{" "}
                  {task.processable.toLocaleString("en-IN")} processed
                </span>
                <span>
                  <FailedCount task={task} onShowFailures={onShowFailures} />{" "}
                  failed
                </span>
              </p>
            </div>
            <TaskMenu task={task} {...menu} />
          </li>
        ))}
      </ul>
    </>
  );
}
