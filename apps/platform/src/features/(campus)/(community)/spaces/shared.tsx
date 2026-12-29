import { HeroSkeleton } from "@/components/site/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "~/lib/session";

export const SORTS = [
  { value: "hot", label: "Hot" },
  { value: "new", label: "New" },
  { value: "top", label: "Top" },
] as const;
export type Sort = (typeof SORTS)[number]["value"];

export const parseSort = (value?: string): Sort =>
  SORTS.some((s) => s.value === value) ? (value as Sort) : "hot";

export const parsePage = (value?: string) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 1 ? Math.min(n, 500) : 1;
};

/** Settings live under the user's first dashboard role, e.g. /student/settings. */
export function useSettingsHref() {
  const session = useSession();
  const role = session?.user.other_roles?.[0] ?? "student";
  return `/${role}/settings/account`;
}

/** Columns that pack posts of any height; each tile keeps its own height. */
export const MASONRY =
  "columns-1 gap-4 @2xl:columns-2 @6xl:columns-3 *:mb-4 *:break-inside-avoid";

export function MasonrySkeleton() {
  const heights = ["h-44", "h-64", "h-36", "h-56", "h-48", "h-40"];
  return (
    <div className={MASONRY} aria-hidden="true">
      {heights.map((h, i) => (
        <Skeleton
          key={`masonry-${i.toString()}`}
          className={`${h} w-full rounded-2xl`}
        />
      ))}
    </div>
  );
}

export function SpacesPending() {
  return (
    <div
      role="status"
      aria-label="Loading Spaces"
      className="mx-auto flex w-full max-w-(--max-app-width) flex-col gap-6 px-4 pb-12 md:px-6"
    >
      <HeroSkeleton actions />
      <div className="flex gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton
            key={`chip-${i.toString()}`}
            className="h-9 w-24 rounded-full"
          />
        ))}
      </div>
      <MasonrySkeleton />
    </div>
  );
}
