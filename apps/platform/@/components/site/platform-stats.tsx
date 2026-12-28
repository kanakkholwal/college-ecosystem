"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { TrendingDown, TrendingUp } from "lucide-react";
import { type ReactNode, Suspense } from "react";
import { LuGithub } from "react-icons/lu";
import {
  dayTime,
  formatDay,
  recentGain,
  StarHistoryChart,
} from "@/components/blocks/star-history";
import { useImpressions } from "@/components/common/impressions";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundary } from "@/components/utils/error-boundary";
import { cn } from "@/lib/utils";
import {
  type AnalyticsTotals,
  percentChange,
  type SiteAnalytics,
} from "~/lib/analytics/types";
import type { RepoStats } from "~/lib/github-stats";
import {
  getRepoStatsLiveFn,
  getSiteAnalyticsFn,
} from "~/lib/platform-stats.fn";

const exact = new Intl.NumberFormat("en-IN");
const percent = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
// The server caches both sources for an hour; refetching sooner would only return the same copy.
const STALE = 60 * 60 * 1000;

const TRAFFIC: { key: keyof AnalyticsTotals; label: string }[] = [
  { key: "users", label: "Users" },
  { key: "pageViews", label: "Page views" },
  { key: "sessions", label: "Sessions" },
];

const tile =
  "flex min-w-0 flex-col gap-3 rounded-2xl bg-background p-5 shadow-(--surface-shadow) dark:bg-popover";

function Sparkline({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const max = Math.max(...points, 1);
  const step = 100 / (points.length - 1);
  const line = points
    .map(
      (v, i) => `${(i * step).toFixed(2)},${(22 - (v / max) * 20).toFixed(2)}`
    )
    .join(" L");
  return (
    <svg
      viewBox="0 0 100 24"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="mt-auto h-8 w-full text-primary"
    >
      <path d={`M${line} L100,24 L0,24 Z`} className="fill-primary/10" />
      <path
        d={`M${line}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Delta({
  current,
  previous,
  days,
}: {
  current: number;
  previous: number;
  days: number;
}) {
  const change = percentChange(current, previous);
  if (change === null) return null;
  const up = change >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-caption text-muted-foreground">
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full bg-muted px-2 font-medium tabular-nums",
          up ? "text-success-strong" : "text-destructive-strong"
        )}
      >
        <Icon className="size-3" aria-hidden="true" />
        {percent.format(change)}%
      </span>
      vs previous {days} days
    </p>
  );
}

function TileHead({ label, note }: { label: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="text-body font-medium text-foreground">{label}</h3>
      {note ? (
        <span className="text-caption text-muted-foreground">{note}</span>
      ) : null}
    </div>
  );
}

const figure =
  "font-heading text-heading-sm font-medium tabular-nums text-foreground";

function ImpressionsTile() {
  const { count, settled } = useImpressions();
  if (count === null && settled) return null;
  return (
    <div className={tile}>
      <TileHead label="Impressions" note="All time" />
      {count === null ? (
        <Skeleton className="h-8 w-32" />
      ) : (
        <p className={figure}>{exact.format(count)}</p>
      )}
    </div>
  );
}

function TrafficTile({
  metric,
  label,
  analytics,
}: {
  metric: keyof AnalyticsTotals;
  label: string;
  analytics: SiteAnalytics;
}) {
  return (
    <div className={tile}>
      <TileHead label={label} note={`Last ${analytics.days} days`} />
      <p className={figure}>{exact.format(analytics.totals[metric])}</p>
      <Delta
        current={analytics.totals[metric]}
        previous={analytics.previousTotals[metric]}
        days={analytics.days}
      />
      <Sparkline points={analytics.series.map((p) => p[metric])} />
    </div>
  );
}

function GithubTile({ repo }: { repo: RepoStats }) {
  const history = repo.history?.length ? repo.history : null;
  const gained = history ? recentGain(history) : 0;
  const facts = [
    { label: "Stars", value: repo.stars },
    { label: "Forks", value: repo.forks },
    ...(repo.contributors === null
      ? []
      : [{ label: "Contributors", value: repo.contributors }]),
  ];
  return (
    <div className={cn(tile, "gap-5")}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-body font-medium text-foreground">GitHub</h3>
        <a
          href={repo.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 min-w-0 items-center gap-2 rounded-full bg-muted px-3 text-body font-medium text-foreground outline-none transition-colors duration-150 hover:bg-foreground/[0.08] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <LuGithub className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{repo.repo}</span>
        </a>
      </div>
      <dl className="grid grid-cols-3 gap-4">
        {facts.map((f) => (
          <div key={f.label} className="flex flex-col gap-0.5">
            <dt className="order-2 text-caption text-muted-foreground">
              {f.label}
            </dt>
            <dd className={cn("order-1", figure)}>{exact.format(f.value)}</dd>
          </div>
        ))}
      </dl>
      {history ? (
        <div className="mt-auto flex flex-col gap-2">
          <StarHistoryChart history={{ repo: repo.repo, data: history }} />
          <p className="text-caption text-muted-foreground">
            {gained > 0
              ? `+${exact.format(gained)} stars in the last 30 days. `
              : ""}
            First star on {formatDay(dayTime(history[0].date))}.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function StatsBand({ title }: { title: ReactNode }) {
  const [{ data: repo }, { data: analytics }] = useSuspenseQueries({
    queries: [
      {
        queryKey: ["platform-stats", "github"],
        queryFn: async () => (await getRepoStatsLiveFn()) ?? null,
        staleTime: STALE,
      },
      {
        queryKey: ["platform-stats", "ga"],
        queryFn: async () => (await getSiteAnalyticsFn()) ?? null,
        staleTime: STALE,
      },
    ],
  });
  const impressions = useImpressions();
  const showImpressions = !impressions.settled || impressions.count !== null;
  const showTraffic = showImpressions || analytics !== null;
  if (!repo && !showTraffic) return null;

  return (
    <div className="flex flex-col gap-8 lg:gap-10">
      {title}
      <div className="grid gap-1 rounded-3xl bg-card p-1 lg:grid-cols-12">
        {showTraffic ? (
          <div
            className={cn(
              "grid gap-1",
              analytics && "sm:grid-cols-2",
              repo ? "lg:col-span-7" : "lg:col-span-12",
              analytics && !repo && "lg:grid-cols-4"
            )}
          >
            <ImpressionsTile />
            {analytics
              ? TRAFFIC.map((m) => (
                  <TrafficTile
                    key={m.key}
                    metric={m.key}
                    label={m.label}
                    analytics={analytics}
                  />
                ))
              : null}
          </div>
        ) : null}
        {repo ? (
          <div
            className={cn(
              "grid",
              showTraffic ? "lg:col-span-5" : "lg:col-span-12"
            )}
          >
            <GithubTile repo={repo} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function BandSkeleton() {
  return (
    <div className="flex flex-col gap-8 lg:gap-10">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <div className="grid gap-1 rounded-3xl bg-card p-1 lg:grid-cols-12">
        <div className="grid gap-1 sm:grid-cols-2 lg:col-span-7">
          {["a", "b", "c", "d"].map((k) => (
            <div key={k} className={tile}>
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
        </div>
        <div className={cn(tile, "lg:col-span-5")}>
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-auto h-44 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

/**
 * Live site traffic (GA4, last 30 days), the exact impressions total and GitHub repo stats.
 * Self-contained so any page can drop it in; each block hides when its source is unset or down.
 */
export function PlatformStats({ className }: { className?: string }) {
  const title = (
    <div className="flex flex-col gap-2">
      <h2 className="text-balance text-heading-lg font-medium text-foreground">
        Built in the open,
        <br />
        <span className="text-primary">counted in the open</span>
      </h2>
      <p className="max-w-lg text-pretty text-body text-muted-foreground">
        Traffic from Google Analytics and activity on GitHub, read live and
        refreshed every hour.
      </p>
    </div>
  );
  return (
    <div
      className={cn(
        "w-full px-1 py-6 empty:hidden sm:px-4 sm:py-8 lg:px-16 lg:py-10",
        className
      )}
    >
      {/* `false`, not null: a null fallback falls through to the error banner. */}
      <ErrorBoundary fallback={false}>
        <Suspense fallback={<BandSkeleton />}>
          <StatsBand title={title} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
