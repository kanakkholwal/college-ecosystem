import { Link } from "~/lib/router";

type QuickFilter = { batch: string; programme: string };

/** The newest batches first, so the shortcuts stay stable between visits instead of shuffling. */
export function pickQuickFilters(
  batches: (string | number)[],
  programmes: string[],
  count = 4
): QuickFilter[] {
  const newest = [...batches].map(String).sort((a, b) => Number(b) - Number(a));
  const out: QuickFilter[] = [];
  for (const batch of newest) {
    for (const programme of programmes) {
      out.push({ batch, programme });
      if (out.length === count) return out;
    }
  }
  return out;
}

export function QuickFilters({ filters }: { filters: QuickFilter[] }) {
  if (filters.length === 0) return null;
  return (
    <nav
      aria-label="Quick filters"
      className="flex flex-wrap items-center justify-center gap-2"
    >
      <span className="text-sm text-muted-foreground">Try</span>
      {filters.map((filter) => (
        <Link
          key={filter.batch + filter.programme}
          href={`/results?batch=${encodeURIComponent(filter.batch)}&programme=${encodeURIComponent(filter.programme)}`}
          className="flex h-7 items-center rounded-full px-2.5 text-sm text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-popover"
        >
          {filter.programme} {filter.batch}
        </Link>
      ))}
    </nav>
  );
}
