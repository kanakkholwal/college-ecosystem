import { PanelSkeleton } from "@/components/application/dashboard/primitives";
import { Skeleton } from "@/components/ui/skeleton";

function FieldsSkeleton({ fields }: { fields: number }) {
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

function FramedSkeleton({ tiles }: { tiles: number }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-card p-1">
      <Skeleton className="mx-4 mt-3 mb-2 h-5 w-32 bg-muted" />
      {Array.from({ length: tiles }, (_, i) => (
        <div
          key={`tile-${i.toString()}`}
          className="flex flex-col gap-2 rounded-xl bg-background p-4 shadow-(--surface-shadow) dark:bg-popover"
        >
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-9 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export default function UserDetailLoading() {
  return (
    <div className="@container flex flex-col gap-6" aria-busy="true">
      <span className="sr-only">Loading user</span>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-24 rounded-md" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-5 w-80 max-w-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <FieldsSkeleton fields={4} />
          <FieldsSkeleton fields={3} />
          <PanelSkeleton rows={2} />
        </div>
        <div className="flex flex-col gap-6">
          <FramedSkeleton tiles={1} />
          <FramedSkeleton tiles={2} />
        </div>
      </div>
    </div>
  );
}
