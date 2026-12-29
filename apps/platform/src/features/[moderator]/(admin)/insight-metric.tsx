import { KpiCard } from "@/components/application/stats-card";
import type { Metric } from "~/actions/community-insights";

/** A 7-day KPI with its 14-day sparkline and the change vs the week before. */
export function InsightMetric({
  label,
  metric,
}: {
  label: string;
  metric: Metric;
}) {
  return (
    <KpiCard
      label={label}
      value={metric.value}
      trend={metric.trend}
      hint="Last 7 days"
      delta={
        metric.change === null
          ? undefined
          : { value: metric.change, unit: "%", period: "vs the week before" }
      }
    />
  );
}
