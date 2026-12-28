"use client";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { useId, useMemo } from "react";
import { Area, AreaChart, XAxis, YAxis } from "recharts";
import { dayTime, formatDay, type StarHistoryData } from "./core";

const DAY = 86_400_000;
const count = new Intl.NumberFormat("en-IN");

/** Running star total as a step line: a count only moves on the days someone stars. */
export default function StarHistoryChart({
  history,
  className,
}: {
  history: StarHistoryData;
  className?: string;
}) {
  const gradient = useId().replace(/:/g, "");
  const rows = useMemo(() => {
    const points = history.data.map((row) => ({
      time: dayTime(row.date),
      stars: row.stars,
    }));
    const first = points[0];
    const last = points.at(-1);
    if (!first || !last) return [];
    const today = Math.floor(Date.now() / DAY) * DAY;
    return [
      { time: first.time - DAY, stars: 0 },
      ...points,
      ...(today > last.time ? [{ time: today, stars: last.stars }] : []),
    ];
  }, [history.data]);

  return (
    <ChartContainer
      config={{ stars: { label: "Stars", color: "var(--chart-1)" } }}
      className={cn("aspect-auto h-44 w-full", className)}
      role="img"
      aria-label={`${history.repo}: stars over time`}
    >
      <AreaChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="var(--color-stars)"
              stopOpacity={0.24}
            />
            <stop
              offset="95%"
              stopColor="var(--color-stars)"
              stopOpacity={0.02}
            />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="time"
          type="number"
          scale="time"
          domain={["dataMin", "dataMax"]}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={40}
          tickFormatter={(value) =>
            formatDay(Number(value), { month: "short", year: "2-digit" })
          }
        />
        <YAxis hide domain={[0, "dataMax"]} allowDecimals={false} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              indicator="line"
              labelFormatter={(_, payload) => {
                const time = payload[0]?.payload?.time;
                return typeof time === "number" ? formatDay(time) : null;
              }}
              formatter={(value) => (
                <span className="font-medium tabular-nums text-foreground">
                  {count.format(Number(value))} stars
                </span>
              )}
            />
          }
        />
        <Area
          dataKey="stars"
          type="stepAfter"
          stroke="var(--color-stars)"
          strokeWidth={2}
          fill={`url(#${gradient})`}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}
