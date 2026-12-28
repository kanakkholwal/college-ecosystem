import { Skeleton } from "@/components/ui/skeleton";

/** Form-column placeholder: heading, lede, then a stack of controls. */
export function AuthFormPending() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-5">
      <span className="sr-only">Loading</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-64 max-w-full" />
        <Skeleton className="h-5 w-80 max-w-full" />
      </div>
      <Skeleton className="h-10 w-full rounded-full" />
      <Skeleton className="h-9 w-full" />
      <div className="flex flex-col gap-4">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={`field-${i.toString()}`} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-9 w-full" />
    </div>
  );
}

/** Whole auth shell, shown while the /auth layout chunk itself loads. */
export function AuthPending() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-4 md:px-6">
        <Skeleton className="size-8 rounded-lg" />
        <div className="flex flex-col gap-1">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 pb-6 md:px-6 lg:grid-cols-[28rem_minmax(0,1fr)] lg:gap-16 xl:gap-24">
        <div className="mx-auto flex w-full max-w-md flex-col justify-center py-2 lg:mx-0">
          <AuthFormPending />
        </div>
        <div className="hidden rounded-2xl bg-card lg:block" />
      </div>
    </div>
  );
}
