"use client";

import { Skeleton } from "@/components/ui/skeleton";
import type { ComponentProps } from "react";
import { lazy, Suspense } from "react";

const GenericAreaChart = lazy(() =>
  import("@/components/extended/chart.area").then((m) => ({
    default: m.GenericAreaChart,
  }))
);

/** Keeps recharts out of the dashboard's first bundle. */
export function AreaChartLazy(props: ComponentProps<typeof GenericAreaChart>) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4 rounded-2xl bg-card p-5">
          <Skeleton className="h-5 w-48 bg-muted" />
          <Skeleton className="h-72 w-full rounded-xl bg-muted" />
        </div>
      }
    >
      <GenericAreaChart {...props} />
    </Suspense>
  );
}
