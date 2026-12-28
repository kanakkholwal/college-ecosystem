import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundary } from "@/components/utils/error-boundary";
import { Suspense } from "react";
import { getPublicStats } from "~/actions/public";
import { getRepoStatsLiveFn } from "~/lib/platform-stats.fn";
import { useServerData } from "~/lib/query";
import { HeroStat, ImpressionsStat } from "./hero-stat";

function StatSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <Skeleton className="h-8 w-16" />
      <span className="text-caption text-muted-foreground">{label}</span>
    </div>
  );
}

function ServerStats() {
  const stats = useServerData(["public-stats"], () => getPublicStats());
  return (
    <>
      <HeroStat label="Members" value={stats.userCount} />
      <HeroStat label="Sign-in sessions" value={stats.sessionCount} />
    </>
  );
}

/** Same query key as the stats band, so the page fetches the cached repo stats once. */
function RepoStars() {
  const repo = useServerData(["platform-stats", "github"], () =>
    getRepoStatsLiveFn()
  );
  return repo ? <HeroStat label="GitHub stars" value={repo.stars} /> : null;
}

/** Live platform numbers under the hero actions; they stream in so the headline never waits. */
export function HeroStats() {
  return (
    <dl className="mt-10 grid max-w-xl grid-cols-2 gap-x-6 gap-y-4 border-t border-border pt-6 sm:grid-cols-4">
      <ImpressionsStat />
      <Suspense
        fallback={
          <>
            <StatSkeleton label="Members" />
            <StatSkeleton label="Sign-in sessions" />
          </>
        }
      >
        <ServerStats />
      </Suspense>
      {/* `false`, not null: a null fallback falls through to the error banner. */}
      <ErrorBoundary fallback={false}>
        <Suspense fallback={<StatSkeleton label="GitHub stars" />}>
          <RepoStars />
        </Suspense>
      </ErrorBoundary>
    </dl>
  );
}
