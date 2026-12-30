"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  CircleAlert,
  Info,
  Loader2,
  type LucideIcon,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const FRAME = "rounded-2xl bg-card p-1";
export const TILE =
  "rounded-xl bg-background shadow-(--surface-shadow) dark:bg-popover";

const STEP_COLS: Record<number, string> = {
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
};

/** `current` past the last index marks every step done. */
export function Stepper({
  steps,
  current,
  label = "Progress",
}: {
  steps: { label: string; hint: string }[];
  current: number;
  label?: string;
}) {
  return (
    <nav aria-label={label}>
      <ol className={cn(FRAME, "grid gap-1", STEP_COLS[steps.length])}>
        {steps.map((step, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <li
              key={step.label}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-start gap-2 rounded-xl px-3 py-3 @xl:flex-row @xl:items-center @xl:gap-3 @xl:px-4",
                active && TILE
              )}
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full text-caption font-medium tabular-nums",
                  done && "bg-primary text-primary-foreground",
                  active && "bg-primary/10 text-primary",
                  !done && !active && "bg-muted text-muted-foreground"
                )}
              >
                {done ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              <span className="flex min-w-0 flex-col">
                <span
                  className={cn(
                    "truncate text-body",
                    active || done
                      ? "font-medium text-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {step.label}
                  {done && <span className="sr-only"> (done)</span>}
                </span>
                <span className="hidden truncate text-caption text-muted-foreground @3xl:block">
                  {done ? "Done" : step.hint}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Determinate when `total` is known, otherwise an honest indeterminate stripe. */
export function JobProgress({
  done,
  total,
  label,
}: {
  done: number;
  total: number | null;
  label: string;
}) {
  // Floored to 2 decimals: rounding showed "100%" at 2,896 of 2,906 with 10 still queued.
  const percent =
    total && total > 0
      ? Math.min(100, Math.floor((done / total) * 10_000) / 100)
      : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 text-body">
        <span className="flex items-center gap-2 text-foreground">
          <Loader2
            className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none"
            aria-hidden="true"
          />
          {label}
        </span>
        <span className="tabular-nums text-muted-foreground">
          {percent === null
            ? "Working"
            : `${done.toLocaleString("en-IN")} of ${total?.toLocaleString("en-IN")} (${percent.toLocaleString("en-IN", { maximumFractionDigits: 2 })}%)`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total ?? undefined}
        aria-valuenow={percent === null ? undefined : done}
        className="relative h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        {percent === null ? (
          <div className="absolute inset-y-0 w-1/3 animate-[job-indeterminate_1.4s_ease-in-out_infinite] rounded-full bg-primary motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-40" />
        ) : (
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${percent}%` }}
          />
        )}
      </div>
      <style>{`@keyframes job-indeterminate{0%{left:-33%}100%{left:100%}}`}</style>
    </div>
  );
}

const STRIP_COLS: Record<number, string> = {
  2: "@xl:grid-cols-2",
  3: "@xl:grid-cols-3",
  4: "@xl:grid-cols-4",
};

/** Framed row of counts, the KPI strip look for job results. */
export function StatStrip({
  children,
  columns = 4,
  label,
  className,
}: {
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
  label: string;
  className?: string;
}) {
  return (
    <dl
      aria-label={label}
      className={cn(
        FRAME,
        "grid grid-cols-2 gap-1",
        STRIP_COLS[columns],
        className
      )}
    >
      {children}
    </dl>
  );
}

const TONE_TEXT = {
  neutral: "text-foreground",
  success: "text-success",
  destructive: "text-destructive",
  warning: "text-warning",
} as const;

export function CountTile({
  label,
  value,
  hint,
  tone = "neutral",
  className,
}: {
  label: string;
  value: number | string;
  hint?: React.ReactNode;
  tone?: keyof typeof TONE_TEXT;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-xl bg-background p-4 dark:bg-popover",
        className
      )}
    >
      <dt className="truncate text-caption text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "font-heading text-heading-sm font-medium tabular-nums",
          TONE_TEXT[tone]
        )}
      >
        {typeof value === "number" ? value.toLocaleString("en-IN") : value}
      </dd>
      {hint && <dd className="text-caption text-muted-foreground">{hint}</dd>}
    </div>
  );
}

const ALERT = {
  destructive: {
    Icon: CircleAlert,
    bg: "bg-destructive/5 dark:bg-destructive/10",
    fg: "text-destructive",
  },
  warning: {
    Icon: TriangleAlert,
    bg: "bg-warning/5 dark:bg-warning/10",
    fg: "text-warning",
  },
  success: {
    Icon: CheckCircle2,
    bg: "bg-success/5 dark:bg-success/10",
    fg: "text-success",
  },
  info: { Icon: Info, bg: "bg-info/5 dark:bg-info/10", fg: "text-info" },
  neutral: { Icon: Info, bg: "bg-muted", fg: "text-muted-foreground" },
} as const;

export function AlertTile({
  tone = "destructive",
  title,
  children,
  action,
  icon,
  className,
}: {
  tone?: keyof typeof ALERT;
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  const meta = ALERT[tone];
  const Icon = icon ?? meta.Icon;
  return (
    <div
      role={tone === "destructive" || tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 rounded-xl p-4",
        meta.bg,
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icon
          className={cn("mt-0.5 size-5 shrink-0", meta.fg)}
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-0.5">
          <p className="text-body font-medium text-foreground">{title}</p>
          {children && (
            <div className="text-body text-muted-foreground">{children}</div>
          )}
        </div>
      </div>
      {action && <div className="flex shrink-0 flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function StatusPill({
  label,
  Icon,
  tone,
  spin = false,
}: {
  label: string;
  Icon: LucideIcon;
  tone: string;
  spin?: boolean;
}) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-2 text-caption font-medium text-foreground">
      <Icon
        className={cn(
          "size-3.5",
          tone,
          spin && "animate-spin motion-reduce:animate-none"
        )}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

/** A section whose data failed to load, with the reason and a retry that refetches its query. */
export function LoadError({
  what,
  reason,
  queryKey,
  className,
}: {
  what: string;
  reason: string;
  queryKey: readonly unknown[];
  className?: string;
}) {
  const queryClient = useQueryClient();
  const [retrying, startRetry] = useTransition();
  return (
    <AlertTile
      title={`${what} couldn't load`}
      className={className}
      action={
        <Button
          variant="outline"
          size="sm"
          disabled={retrying}
          onClick={() =>
            startRetry(async () => {
              await queryClient.invalidateQueries({ queryKey });
            })
          }
        >
          <RefreshCw
            className={cn(
              retrying && "animate-spin motion-reduce:animate-none"
            )}
            aria-hidden="true"
          />
          {retrying ? "Retrying" : "Retry"}
        </Button>
      }
    >
      {reason}
    </AlertTile>
  );
}

export function InlineError({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl bg-destructive/5 p-3 text-body text-foreground dark:bg-destructive/10"
    >
      <CircleAlert
        className="mt-0.5 size-4 shrink-0 text-destructive"
        aria-hidden="true"
      />
      <span>{children}</span>
    </p>
  );
}

export function ErrorTable({
  errors,
  noun = "row",
}: {
  errors: { rollNo: string; error: string }[];
  noun?: string;
}) {
  return (
    <div className={cn(TILE, "overflow-hidden")}>
      <p className="flex items-center gap-2 px-4 pt-3 pb-1 text-body font-medium text-foreground">
        <CircleAlert className="size-4 text-destructive" aria-hidden="true" />
        {errors.length.toLocaleString("en-IN")}{" "}
        {errors.length === 1 ? noun : `${noun}s`} failed
      </p>
      <div className="max-h-72 overflow-auto">
        <table className="w-full text-left text-body">
          <thead className="sticky top-0 bg-background text-caption text-muted-foreground dark:bg-popover">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">
                Roll number
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Reason
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {errors.map((row, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a roll number can fail more than once
              <tr key={`${row.rollNo}-${index}`}>
                <td className="whitespace-nowrap px-4 py-2 text-foreground">
                  {row.rollNo}
                </td>
                <td className="px-4 py-2 text-muted-foreground">{row.error}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
