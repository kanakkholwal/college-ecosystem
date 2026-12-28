import { useParams } from "@tanstack/react-router";
import { KpiGridSkeleton } from "@/components/application/stats-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const keys = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);

// Skeleton defaults to bg-card, which vanishes inside a bg-card placeholder.
const IN_CARD = "bg-muted";

/** Mirrors HeaderBar: optional icon tile, h1 and description, optional actions. */
export function HeaderBarSkeleton({
  icon = true,
  action = false,
}: {
  icon?: boolean;
  action?: boolean;
}) {
  return (
    <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {icon && <Skeleton className="size-11 shrink-0 rounded-xl" />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-8 w-64 max-w-full md:h-9" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      </div>
      {action && <Skeleton className="h-9 w-36 rounded-lg" />}
    </div>
  );
}

/** Mirrors DashboardHeader: greeting, context line, optional actions. */
export function DashboardHeaderSkeleton({ actions = 0 }: { actions?: number }) {
  return (
    <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-end @2xl:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-8 w-72 max-w-full @2xl:h-10" />
        <Skeleton className="h-5 w-[28rem] max-w-full" />
      </div>
      {actions > 0 && (
        <div className="flex gap-2">
          {keys(actions).map((k) => (
            <Skeleton key={k} className="h-9 w-32 rounded-lg" />
          ))}
        </div>
      )}
    </div>
  );
}

/** Mirrors DashboardSection: heading over its content. */
export function SectionSkeleton({
  children,
  description = false,
  className,
}: {
  children: React.ReactNode;
  description?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-44" />
        {description && <Skeleton className="h-4 w-72 max-w-full" />}
      </div>
      {children}
    </div>
  );
}

/** A Panel placeholder: title plus list rows. */
export function CardSkeleton({
  rows = 3,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      className={cn("flex flex-col gap-3 rounded-2xl bg-card p-5", className)}
    >
      <Skeleton className={cn("h-5 w-40", IN_CARD)} />
      {keys(rows).map((k) => (
        <Skeleton key={k} className={cn("h-10 w-full rounded-xl", IN_CARD)} />
      ))}
    </div>
  );
}

/** RouterCard placeholders: icon tile, title, one-line description. */
export function LinkCardsSkeleton({
  count = 3,
  className = "@xl:grid-cols-2 @4xl:grid-cols-3",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-1 gap-3", className)}>
      {keys(count).map((k) => (
        <div key={k} className="flex flex-col gap-4 rounded-2xl bg-card p-5">
          <Skeleton className={cn("size-10 rounded-lg", IN_CARD)} />
          <div className="flex flex-col gap-2">
            <Skeleton className={cn("h-5 w-36", IN_CARD)} />
            <Skeleton className={cn("h-4 w-56 max-w-full", IN_CARD)} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** StatTile placeholders. */
export function StatTilesSkeleton({
  count = 4,
  className = "grid-cols-2 @3xl:grid-cols-4",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-3", className)}>
      {keys(count).map((k) => (
        <div key={k} className="flex flex-col gap-2 rounded-2xl bg-card p-4">
          <Skeleton className={cn("h-3.5 w-20", IN_CARD)} />
          <Skeleton className={cn("h-7 w-16", IN_CARD)} />
        </div>
      ))}
    </div>
  );
}

/** Mirrors TableFrame: header row, then rows split by hairlines. */
export function TableSkeleton({
  rows = 6,
  cols = 4,
  className,
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-card", className)}>
      <div className="flex h-10 items-center gap-6 border-b border-border px-4">
        {keys(cols).map((k) => (
          <Skeleton key={k} className={cn("h-3.5 flex-1", IN_CARD)} />
        ))}
      </div>
      {keys(rows).map((r) => (
        <div
          key={r}
          className="flex h-14 items-center gap-6 border-b border-border px-4 last:border-b-0"
        >
          {keys(cols).map((k, i) => (
            <Skeleton
              key={k}
              className={cn("h-4 flex-1", i === 0 && "flex-[1.5]", IN_CARD)}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Toolbar of a list page: search box plus filters. */
export function ToolbarSkeleton({ filters = 1 }: { filters?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Skeleton className="h-9 w-full max-w-sm rounded-lg" />
      {keys(filters).map((k) => (
        <Skeleton key={k} className="h-9 w-32 rounded-lg" />
      ))}
    </div>
  );
}

/** A form on the page background: legend, then label-over-control rows. */
export function FormSkeleton({
  sections = 2,
  fields = 3,
}: {
  sections?: number;
  fields?: number;
}) {
  return (
    <div className="flex flex-col gap-8">
      {keys(sections).map((s, i) => (
        <div key={s} className="flex flex-col gap-8">
          {i > 0 && <div className="h-px w-full bg-border" />}
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-64 max-w-full" />
            </div>
            {keys(fields).map((f) => (
              <div key={f} className="flex flex-col gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="flex justify-end gap-2">
        <Skeleton className="h-9 w-24 rounded-lg" />
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>
    </div>
  );
}

type Shape = {
  actions: number;
  kpis: number;
  sections: React.ReactNode[];
};

const SHAPES: Record<string, Shape> = {
  admin: {
    actions: 2,
    kpis: 4,
    // Mirrors admin.dashboard: activity and audience beside quick actions and content.
    sections: [
      <div
        key="g"
        className="grid grid-cols-1 gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <div className="flex flex-col gap-6">
          <CardSkeleton rows={5} />
          <CardSkeleton rows={6} />
          <CardSkeleton rows={4} />
        </div>
        <div className="flex flex-col gap-6">
          <CardSkeleton rows={5} />
          <CardSkeleton rows={5} />
        </div>
      </div>,
    ],
  },
  student: {
    actions: 0,
    kpis: 4,
    sections: [
      <div key="t" className="grid grid-cols-1 gap-3 @3xl:grid-cols-5">
        <CardSkeleton className="@3xl:col-span-3" rows={4} />
        <CardSkeleton className="@3xl:col-span-2" rows={3} />
      </div>,
      <div key="r" className="grid grid-cols-1 gap-3 @3xl:grid-cols-2">
        <CardSkeleton rows={3} />
        <CardSkeleton rows={3} />
      </div>,
    ],
  },
  // Warden layouts: KPIs, then a main column beside a 20rem side column.
  warden: {
    actions: 1,
    kpis: 4,
    sections: [
      <div
        key="m"
        className="grid grid-cols-1 gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <div className="flex flex-col gap-6">
          <CardSkeleton rows={5} />
          <CardSkeleton rows={4} />
        </div>
        <CardSkeleton rows={5} />
      </div>,
    ],
  },
  chief_warden: {
    actions: 1,
    kpis: 3,
    sections: [
      <div
        key="m"
        className="grid grid-cols-1 gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <div className="flex flex-col gap-6">
          <CardSkeleton rows={5} />
          <CardSkeleton rows={4} />
        </div>
        <CardSkeleton rows={5} />
      </div>,
    ],
  },
  cr: {
    actions: 1,
    kpis: 2,
    sections: [
      <CardSkeleton key="t" rows={3} />,
      <LinkCardsSkeleton key="c" />,
    ],
  },
  faculty: {
    actions: 0,
    kpis: 0,
    sections: [
      <LinkCardsSkeleton key="t" count={4} className="@xl:grid-cols-2" />,
    ],
  },
  guard: {
    actions: 0,
    kpis: 0,
    sections: [<CardSkeleton key="s" rows={2} />],
  },
};
SHAPES.assistant_warden = SHAPES.warden;

/** The role dashboard while it loads, shaped like that role's dashboard. */
export function DashboardSkeleton({ role }: { role?: string }) {
  const shape = (role && SHAPES[role]) || SHAPES.student;
  return (
    <div
      className="@container flex w-full flex-col gap-10"
      role="status"
      aria-label="Loading dashboard"
    >
      <DashboardHeaderSkeleton actions={shape.actions} />
      {shape.kpis > 0 && <KpiGridSkeleton count={shape.kpis} />}
      {shape.sections.map((section, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
        <SectionSkeleton key={i}>{section}</SectionSkeleton>
      ))}
    </div>
  );
}

/** Route pendingComponent for the role dashboard; reads the role from the URL. */
export function DashboardPending() {
  const { moderator } = useParams({ strict: false });
  return <DashboardSkeleton role={moderator} />;
}
