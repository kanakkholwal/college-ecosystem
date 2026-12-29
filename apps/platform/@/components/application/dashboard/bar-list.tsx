import type React from "react";
import { cn } from "@/lib/utils";

export type BarListItem = {
  key: string;
  label: React.ReactNode;
  value: number;
};

/** Ranked rows with a quiet bar behind each label, scaled to the largest value. */
export function BarList({
  items,
  empty = "Nothing yet",
  className,
}: {
  items: BarListItem[];
  empty?: string;
  className?: string;
}) {
  if (items.length === 0) {
    return <p className="text-body text-muted-foreground">{empty}</p>;
  }
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className={cn("flex flex-col gap-1", className)}>
      {items.map((item) => (
        <li
          key={item.key}
          className="relative flex items-center gap-3 rounded-lg px-3 py-2"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 rounded-lg bg-foreground/[0.06]"
            style={{ width: `${(item.value / max) * 100}%` }}
          />
          <span className="relative min-w-0 flex-1 truncate text-body text-foreground">
            {item.label}
          </span>
          <span className="relative text-body font-medium tabular-nums text-foreground">
            {item.value.toLocaleString("en-IN")}
          </span>
        </li>
      ))}
    </ul>
  );
}
