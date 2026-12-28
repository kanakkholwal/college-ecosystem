import { Skeleton } from "@/components/ui/skeleton";

export default function LoadingTimetableEditor() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <div className="flex items-start gap-3">
        <Skeleton className="size-10 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-8 w-56 max-w-full" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3 rounded-2xl bg-card p-5">
          <Skeleton className="size-10 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-56 max-w-full" />
          </div>
          <Skeleton className="hidden h-9 w-32 sm:block" />
        </div>
        <Skeleton className="h-8 w-44 rounded-lg" />
        <div className="rounded-2xl bg-card p-1">
          <div className="overflow-hidden rounded-xl bg-background p-2 shadow-(--surface-shadow) dark:bg-popover">
            <div className="grid min-w-[40rem] grid-cols-[5rem_repeat(5,minmax(0,1fr))] gap-2">
              {Array.from({ length: 36 }, (_, i) =>
                i % 6 === 0 ? (
                  <Skeleton
                    key={`cell-${i.toString()}`}
                    className="mt-2 ml-auto h-4 w-14"
                  />
                ) : (
                  <Skeleton
                    key={`cell-${i.toString()}`}
                    className="h-18 rounded-lg"
                  />
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
