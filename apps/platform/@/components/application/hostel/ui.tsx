import {
  ArrowRight,
  CheckCheck,
  CircleCheck,
  CircleX,
  Clock,
  FileSpreadsheet,
  LogOut,
  type LucideIcon,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { Link } from "~/lib/router";
import type { HostelType, OutPassType } from "~/models/hostel_n_outpass";

/** Grey rim that holds raised tiles, as on the admin dashboard. */
export const FRAME = "rounded-2xl bg-card p-1";
/** A raised tile inside a FRAME. */
export const TILE = "rounded-xl bg-background dark:bg-popover";

export const campusFormat = (
  date: string | Date,
  options: Intl.DateTimeFormatOptions
) =>
  new Intl.DateTimeFormat("en-IN", {
    ...options,
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));

export const shortDateTime = (date: string | Date) =>
  campusFormat(date, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

export const HOSTEL_KIND: Record<
  HostelType["gender"],
  { short: string; long: string }
> = {
  male: { short: "Boys", long: "Boys' hostel" },
  female: { short: "Girls", long: "Girls' hostel" },
  guest_hostel: { short: "Guests", long: "Guest hostel" },
};

export const STAFF_ROLE_LABEL: Record<string, string> = {
  warden: "Warden",
  assistant_warden: "Assistant warden",
  mmca: "MMCA",
};

export const REASON_LABEL: Record<OutPassType["reason"], string> = {
  outing: "Outing",
  market: "Market",
  home: "Home",
  medical: "Medical",
  other: "Other",
};

export const OUTPASS_STATUS_META: Record<
  OutPassType["status"],
  { label: string; tone: string; Icon: typeof Clock }
> = {
  pending: { label: "Pending", tone: "text-warning", Icon: Clock },
  approved: { label: "Approved", tone: "text-success", Icon: CircleCheck },
  rejected: { label: "Rejected", tone: "text-destructive", Icon: CircleX },
  in_use: { label: "Out now", tone: "text-info", Icon: LogOut },
  processed: {
    label: "Returned",
    tone: "text-muted-foreground",
    Icon: CheckCheck,
  },
};

/** Status or fact as a pill: glyph and word, colour only on the glyph and word. */
export function Pill({
  children,
  Icon,
  tone,
  className,
}: {
  children: React.ReactNode;
  Icon?: LucideIcon;
  tone?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-2 text-caption font-medium text-foreground",
        tone,
        className
      )}
    >
      {Icon && <Icon className="size-3.5 shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function OutpassStatusTag({
  status,
  className,
}: {
  status: OutPassType["status"];
  className?: string;
}) {
  const meta = OUTPASS_STATUS_META[status] ?? OUTPASS_STATUS_META.pending;
  return (
    <Pill Icon={meta.Icon} tone={meta.tone} className={className}>
      {meta.label}
    </Pill>
  );
}

export function TableFrame({
  children,
  caption,
  className,
  variant = "card",
}: {
  children: React.ReactNode;
  caption: string;
  className?: string;
  /** `tile` renders the table on a raised tile for use inside a FRAME. */
  variant?: "card" | "tile";
}) {
  return (
    <div
      className={cn(
        "overflow-x-auto",
        variant === "tile"
          ? cn(TILE, "[&_th]:bg-transparent")
          : "rounded-2xl bg-card",
        className
      )}
    >
      <table className="w-full border-separate border-spacing-0 text-body">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function Th({
  children,
  className,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      className={cn(
        "h-10 whitespace-nowrap border-b border-border bg-card px-4 text-left text-caption font-medium text-muted-foreground",
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td
      className={cn(
        "border-b border-border px-4 py-3 align-middle group-last/row:border-b-0",
        className
      )}
    >
      {children}
    </td>
  );
}

/** A list or table in a grey frame: toolbar, then tiles, then a footer, all inside one rim. */
export function DataFrame({
  label,
  toolbar,
  children,
  className,
}: {
  label: string;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={label}
      className={cn("@container flex flex-col gap-1", FRAME, className)}
    >
      {toolbar && (
        <div className="flex flex-wrap items-center gap-2 p-1">{toolbar}</div>
      )}
      {children}
    </section>
  );
}

export function FrameFooter({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 px-3 py-1.5 text-body text-muted-foreground",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Empty, no-match or error state, inside the frame it replaces. */
export function FrameState({
  icon,
  title,
  description,
  action,
  tone,
}: {
  icon: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  tone?: "error";
}) {
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        TILE,
        "flex flex-col items-center gap-2 px-4 py-12 text-center"
      )}
    >
      <span
        className={cn(
          "mb-2 grid size-11 place-items-center rounded-xl bg-card [&_svg]:size-5",
          tone === "error" ? "text-destructive" : "text-foreground"
        )}
      >
        {icon}
      </span>
      <p className="text-body font-medium text-foreground">{title}</p>
      {description && (
        <p className="max-w-sm text-pretty text-body text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Table rows on a tile from @2xl, stacked raised rows below it. */
export function FrameRowsSkeleton({ rows = 6 }: { rows?: number }) {
  const keys = Array.from({ length: rows }, (_, i) => `r${i}`);
  return (
    <>
      <span className="sr-only">Loading</span>
      <div className={cn(TILE, "hidden flex-col @2xl:flex")} aria-hidden="true">
        <div className="flex h-10 items-center gap-6 border-b border-border px-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="ml-auto h-3 w-20" />
        </div>
        {keys.map((k) => (
          <div
            key={k}
            className="flex h-15 items-center gap-6 border-b border-border px-4 last:border-b-0"
          >
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1 @2xl:hidden" aria-hidden="true">
        {keys.slice(0, 4).map((k) => (
          <div key={k} className={cn(TILE, "flex flex-col gap-2 p-4")}>
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </>
  );
}

export function MobileRows({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <ul aria-label={label} className="flex flex-col gap-1 @2xl:hidden">
      {children}
    </ul>
  );
}

export function MobileRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <li className={cn(TILE, "flex flex-col gap-2 px-4 py-3", className)}>
      {children}
    </li>
  );
}

export type RowItem = {
  label: string;
  Icon: LucideIcon;
  href?: string;
  value?: React.ReactNode;
  hint?: string;
  /** Tints the icon, for rows that need attention. */
  tone?: string;
};

/** Raised rows in a frame: quick actions, attention items, totals. */
export function RowList({ rows, label }: { rows: RowItem[]; label: string }) {
  return (
    <ul aria-label={label} className={cn(FRAME, "flex flex-col gap-1")}>
      {rows.map((row) => {
        const inner = (
          <>
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-lg bg-card transition-colors duration-150",
                row.tone ?? "text-muted-foreground group-hover:text-primary"
              )}
            >
              <row.Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body text-foreground">
                {row.label}
              </span>
              {row.hint && (
                <span className="block truncate text-caption text-muted-foreground">
                  {row.hint}
                </span>
              )}
            </span>
            {row.value !== undefined && (
              <span className="shrink-0 font-medium tabular-nums text-foreground">
                {row.value}
              </span>
            )}
            {row.href && (
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            )}
          </>
        );
        const base = cn(TILE, "group flex items-center gap-3 px-3 py-2.5");
        return (
          <li key={row.label}>
            {row.href ? (
              <Link
                href={row.href}
                className={cn(
                  base,
                  "outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-muted"
                )}
              >
                {inner}
              </Link>
            ) : (
              <div className={base}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function RowListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className={cn(FRAME, "flex flex-col gap-1")} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => `r${i}`).map((k) => (
        <div
          key={k}
          className={cn(TILE, "flex items-center gap-3 px-3 py-2.5")}
        >
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  );
}

/** Facts as framed `dl` rows, for the side column of a detail page. */
export function FactList({
  label,
  items,
}: {
  label: string;
  items: { label: string; value: React.ReactNode }[];
}) {
  return (
    <dl aria-label={label} className={cn(FRAME, "flex flex-col gap-1")}>
      {items.map((item, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: labels repeat (two assistant wardens) and the list never reorders
          key={`${item.label}-${i}`}
          className={cn(
            TILE,
            "flex items-start justify-between gap-4 px-4 py-3"
          )}
        >
          <dt className="shrink-0 text-body text-muted-foreground">
            {item.label}
          </dt>
          <dd className="min-w-0 text-right text-body font-medium text-foreground">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Numbers in one framed strip, e.g. an import's outcome. */
export function FigureStrip({
  label,
  items,
}: {
  label: string;
  items: { label: string; value: number | string; tone?: string }[];
}) {
  return (
    <dl
      aria-label={label}
      className={cn(FRAME, "grid grid-cols-2 gap-1 @3xl:grid-cols-4")}
    >
      {items.map((item) => (
        <div key={item.label} className={cn(TILE, "flex flex-col gap-1 p-4")}>
          <dt className="text-caption font-medium text-muted-foreground">
            {item.label}
          </dt>
          <dd
            className={cn(
              "font-heading text-heading-sm font-medium tabular-nums",
              item.tone ?? "text-foreground"
            )}
          >
            {typeof item.value === "number"
              ? item.value.toLocaleString("en-IN")
              : item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Steps of an import: the current one raised, finished ones ticked. */
export function Stepper({
  steps,
  current,
  label = "Steps",
}: {
  steps: string[];
  /** 1-based. */
  current: number;
  label?: string;
}) {
  return (
    <ol
      aria-label={label}
      className={cn(FRAME, "flex gap-1 overflow-x-auto text-body")}
    >
      {steps.map((step, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "current" : "todo";
        return (
          <li
            key={step}
            aria-current={state === "current" ? "step" : undefined}
            className={cn(
              "flex min-w-fit flex-1 items-center gap-2 rounded-xl px-3 py-2",
              state === "current" && TILE,
              state === "todo" ? "text-muted-foreground" : "text-foreground"
            )}
          >
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full text-caption font-medium tabular-nums",
                state === "current"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              )}
            >
              {state === "done" ? (
                <CircleCheck
                  className="size-4 text-success"
                  aria-hidden="true"
                />
              ) : (
                n
              )}
            </span>
            <span className={cn(state === "current" && "font-medium")}>
              {step}
            </span>
            {state === "done" && <span className="sr-only">, done</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Share of beds taken as one bar; turns warning near full. */
export function OccupancyBar({
  taken,
  total,
  className,
}: {
  taken: number;
  total: number;
  className?: string;
}) {
  const pct = total > 0 ? Math.min(100, (taken / total) * 100) : 0;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block h-1.5 w-full overflow-hidden rounded-full bg-muted",
        className
      )}
    >
      <span
        className={cn(
          "block h-full rounded-full",
          pct >= 95 ? "bg-warning" : "bg-primary"
        )}
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}

/** The upload step of a sheet import: a card-sized target for an .xlsx file. */
export function FileDrop({
  id,
  hint,
  onFile,
}: {
  id: string;
  hint: React.ReactNode;
  onFile: (file: File | undefined) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl bg-card px-4 py-12 text-center transition-colors duration-150 hover:bg-muted has-focus-visible:ring-2 has-focus-visible:ring-ring"
    >
      <span className="mb-1 grid size-11 place-items-center rounded-xl bg-background text-muted-foreground shadow-(--surface-shadow) dark:bg-popover">
        <FileSpreadsheet className="size-5" aria-hidden="true" />
      </span>
      <span className="text-body font-medium text-foreground">
        Choose an .xlsx file
      </span>
      <span className="max-w-md text-pretty text-body text-muted-foreground">
        {hint}
      </span>
      <input
        id={id}
        type="file"
        accept=".xlsx"
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </label>
  );
}

/** Tinted note for a whole step or form, e.g. a warning before an import. */
export function Notice({
  tone,
  Icon,
  children,
}: {
  tone: "destructive" | "warning" | "success" | "info";
  Icon: LucideIcon;
  children: React.ReactNode;
}) {
  const tones = {
    destructive:
      "bg-destructive/5 dark:bg-destructive/10 [&>svg]:text-destructive",
    warning: "bg-warning/5 dark:bg-warning/10 [&>svg]:text-warning",
    success: "bg-success/5 dark:bg-success/10 [&>svg]:text-success",
    info: "bg-info/5 dark:bg-info/10 [&>svg]:text-info",
  };
  return (
    <div
      role={tone === "destructive" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-2xl px-4 py-3 text-body text-foreground",
        tones[tone]
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <Button variant="outline" size="icon-sm" disabled aria-label={label}>
        {children}
      </Button>
    );
  }
  return (
    <ButtonLink
      href={href}
      variant="outline"
      size="icon-sm"
      aria-label={label}
      scroll={false}
    >
      {children}
    </ButtonLink>
  );
}

export function AccessNotice({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl bg-card p-5"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl text-destructive bg-background shadow-(--surface-shadow) dark:bg-popover">
        <ShieldAlert className="size-5" aria-hidden="true" />
      </span>
      <div className="space-y-1">
        <p className="text-body-lg font-medium text-foreground">{title}</p>
        <p className="text-body text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-card p-4">
      <p className="text-caption font-medium text-muted-foreground">{label}</p>
      <p className="font-heading text-heading-sm font-medium tabular-nums text-foreground">
        {typeof value === "number" ? value.toLocaleString("en-IN") : value}
      </p>
      {hint && <p className="text-caption text-muted-foreground">{hint}</p>}
    </div>
  );
}
