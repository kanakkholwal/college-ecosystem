import { Skeleton } from "@/components/ui/skeleton";

export default function EventLoading() {
  return (
    <div className="@container flex flex-col gap-8" aria-busy="true">
      <span className="sr-only">Loading event</span>
      <Skeleton className="h-8 w-28 rounded-md" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Skeleton className="size-11 shrink-0 rounded-xl" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-8 w-2/3 max-w-md" />
            <Skeleton className="h-5 w-40" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-20 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-4 rounded-2xl bg-card p-5">
          <Skeleton className="h-5 w-44 bg-muted" />
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 @xl:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
              <div key={i} className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-16 bg-muted" />
                <Skeleton className="h-4 w-48 max-w-full bg-muted" />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-1.5 pt-2">
            <Skeleton className="h-3.5 w-20 bg-muted" />
            <Skeleton className="h-4 w-full bg-muted" />
            <Skeleton className="h-4 w-3/4 bg-muted" />
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl bg-card p-5">
          <Skeleton className="h-5 w-36 bg-muted" />
          <Skeleton className="h-4 w-56 max-w-full bg-muted" />
          <Skeleton className="h-24 w-full rounded-xl bg-background shadow-(--surface-shadow) dark:bg-popover" />
          <Skeleton className="h-8 w-40 rounded-md bg-muted" />
        </div>
      </div>
    </div>
  );
}
