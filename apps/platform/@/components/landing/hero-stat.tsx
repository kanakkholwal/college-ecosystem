"use client";

import { CountUp } from "@/components/animation/count-up";
import { useImpressions } from "@/components/common/impressions";
import { Skeleton } from "@/components/ui/skeleton";

const exact = new Intl.NumberFormat("en-IN");

export function HeroStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="order-2 text-caption text-muted-foreground">{label}</dt>
      <dd className="order-1 font-heading text-heading-sm font-medium tabular-nums text-foreground">
        <CountUp value={value} />
      </dd>
    </div>
  );
}

/** The exact per-view total, shared with the stats band so a page records one view; hidden if it can't be read. */
export function ImpressionsStat() {
  const { count, settled } = useImpressions();
  if (count === null) {
    if (settled) return null;
    return (
      <div className="flex flex-col gap-0.5">
        <Skeleton className="h-8 w-16" />
        <span className="text-caption text-muted-foreground">Impressions</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="order-2 text-caption text-muted-foreground">
        Impressions
      </dt>
      <dd className="order-1 font-heading text-heading-sm font-medium tabular-nums text-foreground">
        {exact.format(count)}
      </dd>
    </div>
  );
}
