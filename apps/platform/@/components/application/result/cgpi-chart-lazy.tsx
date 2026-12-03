"use client";

import { Skeleton } from "@/components/ui/skeleton";
import type { ComponentProps } from "react";
import { lazy, Suspense } from "react";

const CGPIChart = lazy(() =>
  import("./chart").then((m) => ({ default: m.CGPIChart }))
);

/** Recharts only loads when the Graph tab mounts, keeping it out of the result page's first bundle. */
export function CGPIChartLazy(props: ComponentProps<typeof CGPIChart>) {
  return (
    <Suspense fallback={<Skeleton className="h-87 w-full rounded-xl" />}>
      <CGPIChart {...props} />
    </Suspense>
  );
}
