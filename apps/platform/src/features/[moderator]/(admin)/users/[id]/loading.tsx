import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { FRAME, TILE } from "../shared";
import { SessionsSkeleton } from "./sessions";

export function FieldsSkeleton({ fields }: { fields: number }) {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-5 w-24" />
      <div className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
        {Array.from({ length: fields }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

function FactsSkeleton({ rows }: { rows: number }) {
  return (
    <div className={cn(FRAME, "flex flex-col gap-1")}>
      <div className="flex min-h-11 items-center px-4 py-1">
        <Skeleton className="h-5 w-24" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
          key={i}
          className={cn(
            TILE,
            "flex min-h-11 items-center justify-between gap-3 px-3"
          )}
        >
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-28" />
        </div>
      ))}
    </div>
  );
}

export default function UserDetailLoading() {
  return (
    <div className="@container flex w-full flex-col gap-8" aria-busy="true">
      <span className="sr-only">Loading user</span>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Skeleton className="size-14 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-64 max-w-full" />
            <Skeleton className="h-5 w-72 max-w-full" />
            <div className="flex gap-1">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-28 rounded-full" />
            </div>
          </div>
        </div>
        <Skeleton className="size-8 rounded-md" />
      </div>
      <div className="grid grid-cols-1 items-start gap-10 @5xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:gap-8">
        <div className="flex min-w-0 flex-col gap-8">
          <FieldsSkeleton fields={4} />
          <FieldsSkeleton fields={3} />
        </div>
        <div className="flex flex-col gap-6">
          <FactsSkeleton rows={5} />
          <SessionsSkeleton />
        </div>
      </div>
    </div>
  );
}
