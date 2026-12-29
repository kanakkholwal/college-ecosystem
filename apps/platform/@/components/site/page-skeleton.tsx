import { useRouterState } from "@tanstack/react-router";
import { PanelSkeleton } from "@/components/application/dashboard/primitives";
import { HeroBackdrop } from "@/components/site/hero-backdrop";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { DashboardHeaderSkeleton } from "~/features/[moderator]/dashboards/skeletons";

/** Loading twin of BaseHeroSection: same frame, spacing and dither, so nothing shifts when the page lands. */
export function HeroSkeleton({
  search = false,
  actions = false,
}: {
  search?: boolean;
  actions?: boolean;
}) {
  return (
    <div className="relative isolate mx-auto flex w-full flex-col items-center px-4 py-12 sm:py-16">
      <HeroBackdrop />
      <Skeleton className="h-7 w-48 -rotate-2 rounded-md" />
      <Skeleton className="mt-4 h-10 w-72 max-w-full md:h-12 md:w-md" />
      <Skeleton className="mt-2 h-10 w-44 md:h-12" />
      <Skeleton className="mt-4 h-5 w-full max-w-md" />
      {search && <Skeleton className="mt-8 h-12 w-full max-w-3xl rounded-xl" />}
      {actions && (
        <div className="mt-8 flex gap-3">
          <Skeleton className="h-10 w-32 rounded-lg" />
          <Skeleton className="h-10 w-28 rounded-lg" />
        </div>
      )}
    </div>
  );
}

/** Loading twin of PageHero on the public rail: left-aligned badge, two-line title and lede. */
function PublicHeroSkeleton() {
  return (
    <div className="flex flex-col pt-10 pb-6 sm:pt-16 sm:pb-10">
      <Skeleton className="h-7 w-44 -rotate-2 rounded-md" />
      <Skeleton className="mt-4 h-10 w-80 max-w-full md:h-14 md:w-lg" />
      <Skeleton className="mt-2 h-10 w-56 md:h-14" />
      <Skeleton className="mt-5 h-5 w-full max-w-xl" />
      <Skeleton className="mt-2 h-5 w-2/3 max-w-md" />
    </div>
  );
}

type Group = "dashboard" | "campus" | "public";

/** Router-wide fallback for pages without their own: matches the route group's header, then content. */
export function PagePending() {
  const group = useRouterState({
    select: (s): Group => {
      const ids = s.matches.map((m) => m.routeId as string);
      if (ids.some((id) => id.startsWith("/$moderator"))) return "dashboard";
      if (ids.some((id) => id.startsWith("/_campus"))) return "campus";
      return "public";
    },
  });

  if (group === "dashboard") {
    return (
      <div
        role="status"
        aria-label="Loading page"
        className="@container flex w-full flex-col gap-8"
      >
        <DashboardHeaderSkeleton actions={1} />
        <PanelSkeleton rows={6} />
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading page"
      className={cn(
        "flex w-full flex-col pb-12",
        group === "campus"
          ? "mx-auto max-w-(--max-app-width) px-4 md:px-6"
          : "rail-column"
      )}
    >
      {group === "campus" ? <HeroSkeleton search /> : <PublicHeroSkeleton />}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton
            key={`page-card-${i.toString()}`}
            className="h-40 rounded-2xl"
          />
        ))}
      </div>
    </div>
  );
}

/** Article page while it loads: breadcrumb, header, cover and prose, with the TOC rail when wide. */
export function ArticlePending() {
  return (
    <div
      role="status"
      aria-label="Loading article"
      className="@container/article rail-column pt-10 pb-16"
    >
      <div className="grid grid-cols-1 gap-10 @5xl/article:grid-cols-[minmax(0,1fr)_14rem] @6xl/article:grid-cols-[9rem_minmax(0,1fr)_14rem]">
        <div className="hidden @6xl/article:block" />
        <div className="flex min-w-0 flex-col">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-10 h-4 w-28" />
          <Skeleton className="mt-5 h-10 w-full max-w-2xl @3xl/article:h-14" />
          <Skeleton className="mt-2 h-10 w-2/3 @3xl/article:h-14" />
          <Skeleton className="mt-5 h-5 w-full max-w-prose" />
          <div className="mt-5 flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>
          <Skeleton className="mt-10 aspect-[16/9] w-full rounded-2xl" />
          <div className="mt-10 flex max-w-3xl flex-col gap-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton
                key={`prose-${i.toString()}`}
                className={cn("h-4", i % 3 === 2 ? "w-3/4" : "w-full")}
              />
            ))}
          </div>
        </div>
        <div className="hidden flex-col gap-3 @5xl/article:flex">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-36" />
        </div>
      </div>
    </div>
  );
}
