import { Skeleton } from "@/components/ui/skeleton";

export default function LoadingTimetable() {
  return (
    <div
      className="mx-auto flex w-full max-w-(--max-app-width) flex-col px-4 pt-6 pb-16 md:px-6"
      aria-busy="true"
    >
      <Skeleton className="mb-6 h-8 w-24 rounded-lg" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-5 w-full max-w-md" />
      </div>
      <Skeleton className="mt-8 h-7 w-44" />
      <Skeleton className="mt-4 h-11 w-full rounded-2xl" />

      <div className="mt-4 grid grid-cols-5 gap-1 rounded-2xl bg-card p-1 md:hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={`day-${i.toString()}`} className="h-14 rounded-xl" />
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-2 md:hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={`agenda-${i.toString()}`}
            className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-3"
          >
            <Skeleton className="mt-4 ml-auto h-5 w-14" />
            <div className="rounded-2xl bg-card p-1">
              <Skeleton className="h-20 rounded-xl" />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 hidden rounded-2xl bg-card p-1 md:block">
        <div className="rounded-xl bg-background p-2 shadow-(--surface-shadow) dark:bg-popover">
          <div className="grid h-10 grid-cols-[5rem_repeat(5,minmax(0,1fr))] items-center gap-2">
            <span />
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton
                key={`head-${i.toString()}`}
                className="mx-auto h-4 w-16"
              />
            ))}
          </div>
          <div className="grid grid-cols-[5rem_repeat(5,minmax(0,1fr))] gap-2">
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
  );
}
