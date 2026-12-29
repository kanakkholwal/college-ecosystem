import {
  ArrowRight,
  CalendarDays,
  DoorOpen,
  Eye,
  FileSpreadsheet,
  type LucideIcon,
  MessagesSquare,
  ScanSearch,
  UserPlus,
  Users,
  Vote,
} from "lucide-react";
import { AreaChartLazy } from "@/components/application/dashboard/area-chart-lazy";
import { PeriodTabs } from "@/components/application/dashboard/period-tabs";
import {
  DashboardHeader,
  DashboardRoot,
  DashboardSection,
  RankedBars,
  SectionError,
} from "@/components/application/dashboard/primitives";
import { greeting, useViewer } from "@/components/application/dashboard/viewer";
import {
  DeltaText,
  KpiCard,
  KpiGrid,
  KpiGridSkeleton,
} from "@/components/application/stats-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { cn } from "@/lib/utils";
import {
  getPlatformDBStats,
  getSignInMethods,
  getUsersByDepartment,
  getUsersByGender,
  getUsersByRole,
  sessions_CountAndGrowth,
  type UserCountAndGrowthResult,
  users_CountAndGrowth,
} from "~/actions/dashboard.admin";
import {
  getDepartmentCode,
  getDepartmentShort,
} from "~/constants/core.departments";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import { extractVisitorCountFn as extractVisitorCount } from "~/lib/third-party/github.fn";
import { TIME_INTERVALS, type TimeInterval } from "~/utils/process";
import { changeCase } from "~/utils/string";
import { METHOD_LABEL } from "./admin/format";
import { RecentActivity } from "./admin/recent-activity";
import { AdminActionsMenu } from "./admin-actions";

interface AdminDashboardProps {
  role: string;
  searchParams: { period?: string; details?: string };
}

const PERIOD_COPY: Record<
  TimeInterval,
  { current: string; previous: string; bucket: "date" | "time" | "month" }
> = {
  last_hour: {
    current: "the last hour",
    previous: "vs previous hour",
    bucket: "time",
  },
  last_24_hours: {
    current: "the last 24 hours",
    previous: "vs previous 24 hours",
    bucket: "time",
  },
  last_week: { current: "this week", previous: "vs last week", bucket: "date" },
  last_month: {
    current: "this month",
    previous: "vs last month",
    bucket: "date",
  },
  last_year: {
    current: "this year",
    previous: "vs last year",
    bucket: "month",
  },
};

const TILE = "rounded-xl bg-background p-5 dark:bg-popover";
const FRAME = "rounded-2xl bg-card p-1";

function parsePeriod(value?: string): TimeInterval {
  return TIME_INTERVALS.some((option) => option.value === value)
    ? (value as TimeInterval)
    : "last_week";
}

export default function AdminDashboard({
  role,
  searchParams,
}: AdminDashboardProps) {
  const period = parsePeriod(searchParams?.period);
  const copy = PERIOD_COPY[period];
  const viewer = useViewer();

  return (
    <DashboardRoot>
      <DashboardHeader
        title={greeting(viewer?.name)}
        context={`Platform activity for ${copy.current}, compared with the period before.`}
        actions={
          <>
            <PeriodTabs value={period} />
            <AdminActionsMenu />
          </>
        }
      />

      <ErrorBoundaryWithSuspense
        loadingFallback={<KpiGridSkeleton />}
        fallback={<SectionError what="Key numbers" />}
      >
        <AdminKpis period={period} role={role} />
      </ErrorBoundaryWithSuspense>

      <div className="grid grid-cols-1 gap-10 @5xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:gap-6">
        <div className="flex min-w-0 flex-col gap-10">
          <ErrorBoundaryWithSuspense
            loadingFallback={<FrameSkeleton height="h-80" />}
            fallback={<SectionError what="Activity" />}
          >
            <ActivityCard period={period} />
          </ErrorBoundaryWithSuspense>

          <RecentActivity
            period={period}
            periodCopy={copy.current}
            full={searchParams?.details === "full"}
            role={role}
          />

          <DashboardSection
            id="audience"
            title="Who uses the platform"
            description="All accounts, all time."
            viewAll={{ href: `/${role}/users`, label: "Manage users" }}
          >
            <ErrorBoundaryWithSuspense
              loadingFallback={<FrameSkeleton height="h-72" />}
              fallback={<SectionError what="User breakdown" />}
            >
              <AudienceBreakdown />
            </ErrorBoundaryWithSuspense>
          </DashboardSection>
        </div>

        <aside
          className="flex min-w-0 flex-col gap-10"
          aria-label="Admin tools"
        >
          <QuickActions role={role} />
          <DashboardSection
            id="content"
            title="Content"
            description="Stored records, all time."
          >
            <ErrorBoundaryWithSuspense
              loadingFallback={<FrameSkeleton height="h-64" />}
              fallback={<SectionError what="Content totals" />}
            >
              <ContentTotals role={role} />
            </ErrorBoundaryWithSuspense>
          </DashboardSection>
        </aside>
      </div>
    </DashboardRoot>
  );
}

function FrameSkeleton({ height }: { height: string }) {
  return (
    <div className={FRAME}>
      <div className={cn(TILE, "flex flex-col gap-4")}>
        <Skeleton className="h-5 w-40" />
        <Skeleton className={cn("w-full rounded-lg", height)} />
      </div>
    </div>
  );
}

function currentSeries(stats: {
  graphData: UserCountAndGrowthResult["graphData"];
  periodStart: Date;
}) {
  const start = new Date(stats.periodStart).getTime();
  return stats.graphData
    .filter((point) => new Date(point.timestamp).getTime() >= start)
    .map((point) => point.count);
}

function periodDelta(
  current: number,
  previous: number,
  growthPercent: number,
  period: string
) {
  // A percentage off a zero base is meaningless, so fall back to the raw change.
  return previous > 0
    ? { value: growthPercent, unit: "%", period }
    : { value: current - previous, period };
}

const useGrowth = (period: TimeInterval) =>
  useServerData(["dashboards/admin.dashboard/growth", period], () =>
    Promise.all([users_CountAndGrowth(period), sessions_CountAndGrowth(period)])
  );

function AdminKpis({ period, role }: { period: TimeInterval; role: string }) {
  const copy = PERIOD_COPY[period];
  const [usersStats, sessionsStats] = useGrowth(period);

  return (
    <KpiGrid>
      <KpiCard
        label="New users"
        value={usersStats.currentPeriodCount}
        delta={periodDelta(
          usersStats.currentPeriodCount,
          usersStats.previousPeriodCount,
          usersStats.growthPercent,
          copy.previous
        )}
        trend={currentSeries(usersStats)}
        href={`/${role}/users`}
      />
      <KpiCard
        label="Sign-ins"
        value={sessionsStats.currentPeriodCount}
        delta={periodDelta(
          sessionsStats.currentPeriodCount,
          sessionsStats.previousPeriodCount,
          sessionsStats.growthPercent,
          copy.previous
        )}
        hint={`${sessionsStats.uniqueUsers.toLocaleString("en-IN")} people`}
        trend={currentSeries(sessionsStats)}
      />
      <KpiCard
        label="Signed in now"
        value={sessionsStats.activeUsers}
        hint={
          <span className="inline-flex items-center gap-1.5">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            Live, unexpired sessions
          </span>
        }
      />
      <KpiCard
        label="Total users"
        value={usersStats.totalUsers}
        hint="All accounts, all time"
        href={`/${role}/users`}
      />
    </KpiGrid>
  );
}

const toPoints = (graph: UserCountAndGrowthResult["graphData"], key: string) =>
  graph.map((point) => ({ timestamp: point.timestamp, [key]: point.count }));

/** One chart, two series behind a switch: side-by-side charts halved the width of both. */
function ActivityCard({ period }: { period: TimeInterval }) {
  const copy = PERIOD_COPY[period];
  const [usersStats, sessionsStats] = useGrowth(period);
  const series = [
    {
      value: "signups",
      label: "Sign-ups",
      stats: usersStats,
      key: "users",
      color: "var(--chart-1)",
      empty: "No sign-ups in this window yet",
    },
    {
      value: "signins",
      label: "Sign-ins",
      stats: sessionsStats,
      key: "sessions",
      color: "var(--chart-2)",
      empty: "No sign-ins in this window yet",
    },
  ] as const;

  return (
    <section aria-labelledby="activity-heading">
      <Tabs
        defaultValue="signups"
        variant="segment"
        size="sm"
        className={FRAME}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 pb-3">
          <h2
            id="activity-heading"
            className="text-body-lg font-medium text-foreground"
          >
            Activity
          </h2>
          <TabsList>
            {series.map((s) => (
              <TabsTrigger key={s.value} value={s.value}>
                {s.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {series.map((s) => (
          <TabsContent
            key={s.value}
            value={s.value}
            className={cn(TILE, "flex flex-col gap-5")}
          >
            <dl className="grid grid-cols-3 gap-4">
              <Figure
                label={`In ${copy.current}`}
                value={s.stats.currentPeriodCount}
              />
              <Figure
                label="Period before"
                value={s.stats.previousPeriodCount}
                muted
              />
              <div className="flex flex-col gap-1">
                <dt className="text-caption text-muted-foreground">Change</dt>
                <dd>
                  <DeltaText
                    {...periodDelta(
                      s.stats.currentPeriodCount,
                      s.stats.previousPeriodCount,
                      s.stats.growthPercent,
                      ""
                    )}
                  />
                </dd>
              </div>
            </dl>
            <AreaChartLazy
              className="rounded-none bg-transparent p-0 dark:bg-transparent"
              summary={`${s.stats.currentPeriodCount} ${s.label.toLowerCase()} in ${copy.current}, compared with ${s.stats.previousPeriodCount} in the previous period.`}
              data={toPoints(s.stats.graphData, s.key)}
              series={[{ dataKey: s.key, label: s.label, color: s.color }]}
              xAxisFormat={copy.bucket}
              showYAxis
              showLegend={false}
              chartHeight={240}
              emptyStateMessage={s.empty}
            />
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}

function Figure({
  label,
  value,
  muted,
}: {
  label: string;
  value: number;
  muted?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "font-heading text-subheading font-medium tabular-nums",
          muted ? "text-muted-foreground" : "text-foreground"
        )}
      >
        {value.toLocaleString("en-IN")}
      </dd>
    </div>
  );
}

const GENDER_TONES = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4"];

/** Shares of one whole read better as one bar than as ranked rows. */
function ShareBar({ items }: { items: { label: string; value: number }[] }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total === 0)
    return <p className="text-body text-muted-foreground">No data yet</p>;
  const pct = (value: number) => Math.round((value / total) * 100);
  return (
    <div className="flex flex-col gap-3">
      <div
        className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full"
        aria-hidden="true"
      >
        {items.map((item, i) =>
          item.value > 0 ? (
            <span
              key={item.label}
              className={cn("h-full", GENDER_TONES[i % GENDER_TONES.length])}
              style={{ width: `${(item.value / total) * 100}%` }}
            />
          ) : null
        )}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-body">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-center gap-2">
            <span
              className={cn(
                "size-2 rounded-full",
                GENDER_TONES[i % GENDER_TONES.length]
              )}
              aria-hidden="true"
            />
            <span className="text-foreground">{item.label}</span>
            <span className="tabular-nums text-muted-foreground">
              {item.value.toLocaleString("en-IN")} ({pct(item.value)}%)
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AudienceBreakdown() {
  const [byRole, byDepartment, byGender, byMethod] = useServerData(
    ["dashboards/admin.dashboard/AudienceBreakdown"],
    () =>
      Promise.all([
        getUsersByRole(),
        getUsersByDepartment(),
        getUsersByGender(),
        getSignInMethods(),
      ])
  );

  return (
    <div className={cn(FRAME, "grid grid-cols-1 gap-1 @3xl:grid-cols-2")}>
      <div className={TILE}>
        <h3 className="mb-4 text-body font-medium text-foreground">
          By gender
        </h3>
        <ShareBar
          items={Object.entries(byGender).map(([gender, count]) => ({
            label: changeCase(gender.replaceAll("_", " "), "title"),
            value: count,
          }))}
        />
      </div>
      <div className={TILE}>
        <h3 className="mb-4 text-body font-medium text-foreground">
          By sign-in method
        </h3>
        <ShareBar
          items={(["google", "password", "imported", "other"] as const)
            .filter((method) => method !== "other" || byMethod.other > 0)
            .map((method) => ({
              label: METHOD_LABEL[method],
              value: byMethod[method],
            }))}
        />
        <p className="mt-3 text-caption text-muted-foreground">
          Imported accounts have no linked login yet.
        </p>
      </div>
      <div className={TILE}>
        <h3 className="mb-4 text-body font-medium text-foreground">By role</h3>
        <RankedBars
          unit="accounts"
          items={byRole.map((row) => ({
            label: changeCase(row.role.replaceAll("_", " "), "title"),
            value: row.count,
          }))}
        />
        <p className="mt-3 text-caption text-muted-foreground">
          People with several roles count once per role.
        </p>
      </div>
      <div className={TILE}>
        <h3 className="mb-4 text-body font-medium text-foreground">
          By department
        </h3>
        <RankedBars
          items={byDepartment.map((row) => ({
            label:
              getDepartmentShort(getDepartmentCode(row.department)) ||
              row.department,
            value: row.count,
          }))}
        />
      </div>
    </div>
  );
}

type Row = { label: string; href?: string; Icon: LucideIcon; value?: string };

function RowList({ rows, label }: { rows: Row[]; label: string }) {
  return (
    <ul aria-label={label} className={cn(FRAME, "flex flex-col gap-1")}>
      {rows.map((row) => {
        const inner = (
          <>
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-card text-muted-foreground transition-colors duration-150 group-hover:text-primary">
              <row.Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 truncate text-body text-foreground">
              {row.label}
            </span>
            {row.value !== undefined && (
              <span className="font-medium tabular-nums text-foreground">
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
        const base =
          "group flex items-center gap-3 rounded-xl bg-background px-3 py-2.5 dark:bg-popover";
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

function QuickActions({ role }: { role: string }) {
  return (
    <DashboardSection id="quick-actions" title="Quick actions">
      <RowList
        label="Quick actions"
        rows={[
          { label: "Add a user", href: `/${role}/users/new`, Icon: UserPlus },
          { label: "Find a user", href: `/${role}/users`, Icon: Users },
          {
            label: "Scrape results",
            href: `/${role}/result/scraping`,
            Icon: ScanSearch,
          },
          {
            label: "Add an event",
            href: `/${role}/events/new`,
            Icon: CalendarDays,
          },
          { label: "Add a room", href: `/${role}/rooms/new`, Icon: DoorOpen },
        ]}
      />
    </DashboardSection>
  );
}

function ContentTotals({ role }: { role: string }) {
  const [stats, visits] = useServerData(
    ["dashboards/admin.dashboard/ContentTotals", role],
    () => Promise.all([getPlatformDBStats(), extractVisitorCount()])
  );
  const count = (n: number) => (n > 0 ? n.toLocaleString("en-IN") : "None yet");

  return (
    <RowList
      label="Content totals"
      rows={[
        {
          label: "Results",
          value: count(stats.results),
          href: `/${role}/result`,
          Icon: FileSpreadsheet,
        },
        {
          label: "Space polls",
          value: count(stats.polls),
          href: "/spaces",
          Icon: Vote,
        },
        {
          label: "Space posts",
          value: count(stats.communityPosts),
          href: "/spaces",
          Icon: MessagesSquare,
        },
        {
          label: "Events",
          value: count(stats.events),
          href: `/${role}/events`,
          Icon: CalendarDays,
        },
        {
          label: "Site visits",
          value:
            visits === null ? "Unavailable" : visits.toLocaleString("en-IN"),
          Icon: Eye,
        },
      ]}
    />
  );
}
