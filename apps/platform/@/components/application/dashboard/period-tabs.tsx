"use client";

import { useTransition } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { usePathname, useRouter, useSearchParams } from "~/lib/router";
import { TIME_INTERVALS, type TimeInterval } from "~/utils/process";

const SHORT: Record<TimeInterval, string> = {
  last_hour: "1h",
  last_24_hours: "24h",
  last_week: "7d",
  last_month: "30d",
  last_year: "1y",
};

/** Reporting window as a segmented control; the choice lives in `?period=` so it survives reloads. */
export function PeriodTabs({ value }: { value: TimeInterval }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  return (
    <ToggleGroup
      variant="segmented"
      size="sm"
      label="Reporting period"
      value={value}
      aria-busy={pending}
      onValueChange={(next) => {
        if (typeof next !== "string" || !next || next === value) return;
        const params = new URLSearchParams(searchParams.toString());
        params.set("period", next);
        startTransition(() => {
          router.replace(`${pathname}?${params.toString()}`, { scroll: false });
        });
      }}
    >
      {TIME_INTERVALS.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          aria-label={option.label}
          title={option.label}
          className="tabular-nums"
        >
          {SHORT[option.value as TimeInterval]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
