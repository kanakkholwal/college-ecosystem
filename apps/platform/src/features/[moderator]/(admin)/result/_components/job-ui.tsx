"use client";

import { Check, CircleAlert, Loader2, RefreshCw } from "lucide-react";
import { useRouter } from "~/lib/router";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function StepIndicator({
  steps,
  current,
  label = "Progress",
}: {
  steps: string[];
  current: number;
  label?: string;
}) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
        {steps.map((step, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <li
              key={step}
              className="flex items-center gap-2"
              aria-current={active ? "step" : undefined}
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-caption font-medium tabular-nums",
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
              <span
                className={cn(
                  "text-body",
                  active
                    ? "font-medium text-foreground"
                    : "text-muted-foreground"
                )}
              >
                {step}
                {done && <span className="sr-only"> (done)</span>}
              </span>
              {index < steps.length - 1 && (
                <span
                  className="mx-1 hidden h-px w-6 bg-border sm:block"
                  aria-hidden="true"
                />
              )}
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
  const percent =
    total && total > 0 ? Math.min(100, Math.round((done / total) * 100)) : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 text-body">
        <span className="flex items-center gap-2 text-foreground">
          <Loader2
            className="size-4 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
          {label}
        </span>
        <span className="tabular-nums text-muted-foreground">
          {percent === null
            ? "Working"
            : `${done.toLocaleString("en-IN")} of ${total?.toLocaleString("en-IN")} (${percent}%)`}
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

export function CountTile({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number | string;
  tone?: "neutral" | "success" | "destructive" | "warning";
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-background p-3 shadow-(--surface-shadow) dark:bg-popover">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "font-heading text-subheading font-medium tabular-nums",
          tone === "neutral" && "text-foreground",
          tone === "success" && "text-success",
          tone === "destructive" && "text-destructive",
          tone === "warning" && "text-warning"
        )}
      >
        {typeof value === "number" ? value.toLocaleString("en-IN") : value}
      </dd>
    </div>
  );
}

/** A section whose data failed to load, with the reason and a retry that re-runs the server loaders. */
export function LoadError({
  what,
  reason,
  bare = false,
}: {
  what: string;
  reason: string;
  bare?: boolean;
}) {
  const router = useRouter();
  const [retrying, startRetry] = useTransition();
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-start justify-between gap-3",
        !bare && "rounded-2xl bg-card p-5"
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <CircleAlert
          className="mt-0.5 size-5 shrink-0 text-destructive"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-body font-medium text-foreground">
            {what} couldn't load
          </p>
          <p className="text-body text-muted-foreground">{reason}</p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={retrying}
        onClick={() => startRetry(() => router.refresh())}
      >
        <RefreshCw
          className={cn(retrying && "animate-spin")}
          aria-hidden="true"
        />
        {retrying ? "Retrying" : "Retry"}
      </Button>
    </div>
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
}: {
  errors: { rollNo: string; error: string }[];
}) {
  return (
    <div className="overflow-hidden rounded-xl bg-background shadow-(--surface-shadow) dark:bg-popover">
      <p className="border-b border-border px-4 py-2 text-body font-medium text-foreground">
        {errors.length.toLocaleString("en-IN")}{" "}
        {errors.length === 1 ? "row" : "rows"} failed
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
                <td className="px-4 py-2 font-mono text-foreground">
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
