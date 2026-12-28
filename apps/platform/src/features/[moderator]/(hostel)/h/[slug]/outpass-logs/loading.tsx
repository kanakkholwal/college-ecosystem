import { Skeleton } from "@/components/ui/skeleton";
import {
  HeaderBarSkeleton,
  ToolbarSkeleton,
} from "../../../../dashboards/skeletons";

export function LogsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <span className="sr-only">Loading outpass logs</span>
      <Skeleton className="h-5 w-56" />
      <div className="rounded-2xl bg-card">
        <div className="h-10 border-b border-border" />
        {Array.from({ length: 8 }, (_, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
            key={i}
            className="flex items-center gap-4 border-b border-border px-4 py-3 last:border-b-0"
          >
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-40 bg-muted" />
              <Skeleton className="h-3 w-28 bg-muted" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full bg-muted" />
            <Skeleton className="h-4 w-24 bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-6">
      <HeaderBarSkeleton action />
      <ToolbarSkeleton filters={2} />
      <LogsSkeleton />
    </div>
  );
}
