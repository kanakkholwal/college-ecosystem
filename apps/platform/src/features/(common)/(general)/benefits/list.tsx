"use client";

import { Image } from "@unpic/react";
import {
  ArrowUpRight,
  Award,
  Clapperboard,
  Cpu,
  Gift,
  GraduationCap,
  HeartPulse,
  LayoutGrid,
  type LucideIcon,
  Search,
  ShoppingBag,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useQueryState } from "nuqs";
import { useMemo } from "react";
import AdUnit from "@/components/common/adsense";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type Perk = {
  key: string;
  name: string;
  logo: string;
  value?: string;
  description: string;
  href: string;
  category: string;
  region: string;
  regionLabel: string;
  tags: string[];
  isNew: boolean;
};

export type Option = { id: string; label: string };

const categoryIcons: Record<string, LucideIcon> = {
  all: LayoutGrid,
  "free-stuff": Gift,
  fellowships: Award,
  "Software and Tools": Wrench,
  Technology: Cpu,
  Education: GraduationCap,
  Entertainment: Clapperboard,
  Shopping: ShoppingBag,
  "Health and Wellbeing": HeartPulse,
};

const iconFor = (id: string) => categoryIcons[id] ?? Sparkles;

type Props = {
  perks: Perk[];
  categories: Option[];
  regions: Option[];
};

export default function BenefitsExplorer({
  perks,
  categories,
  regions,
}: Props) {
  const [query, setQuery] = useQueryState("q", { defaultValue: "" });
  const [region, setRegion] = useQueryState("region", { defaultValue: "all" });
  const [category, setCategory] = useQueryState("category", {
    defaultValue: "all",
  });

  const categoryLabels = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.label])),
    [categories]
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return perks.filter(
      (p) =>
        (category === "all" || p.category === category) &&
        // Worldwide offers stay visible under every country filter.
        (region === "all" || p.region === region || p.region === "worldwide") &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)))
    );
  }, [perks, query, region, category]);

  const clear = () => {
    setQuery(null);
    setRegion(null);
    setCategory(null);
  };

  return (
    <section
      id="benefits"
      aria-labelledby="benefits-heading"
      className="@container/perks flex scroll-mt-24 flex-col gap-6"
    >
      <h2 id="benefits-heading" className="sr-only">
        Browse perks
      </h2>

      <form
        aria-label="Search perks"
        onSubmit={(e) => e.preventDefault()}
        className="mx-auto w-full max-w-3xl rounded-2xl bg-card p-1"
      >
        <fieldset className="no-scrollbar flex min-w-0 gap-1 overflow-x-auto border-0 p-1">
          <legend className="sr-only">Filter by category</legend>
          {categories.map((c) => {
            const active = category === c.id;
            const Icon = iconFor(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(c.id)}
                className={cn(
                  "flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm outline-none transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-background font-medium text-foreground shadow-(--surface-shadow) dark:bg-popover"
                    : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"
                )}
              >
                <Icon
                  className={cn("size-3.5", active && "text-primary")}
                  aria-hidden="true"
                />
                {c.label}
              </button>
            );
          })}
        </fieldset>

        <div className="mt-1 flex h-12 items-center gap-2 rounded-xl bg-background pr-1.5 pl-3.5 shadow-(--surface-shadow) focus-within:ring-2 focus-within:ring-ring/40 dark:bg-popover">
          <Search
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <label htmlFor="perk-search" className="sr-only">
            Search perks
          </label>
          <input
            id="perk-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value || null)}
            placeholder="GitHub, Notion, cloud credits..."
            className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-placeholder md:text-sm"
          />
          <Select
            value={region}
            onValueChange={(value) => setRegion(value === "all" ? null : value)}
            items={regions.map((r) => ({ value: r.id, label: r.label }))}
            size="sm"
          >
            <SelectTrigger
              variant="ghost"
              aria-label="Region"
              className="w-auto max-w-40 shrink-0"
            >
              <SelectValue placeholder="All regions" />
            </SelectTrigger>
            <SelectContent align="end">
              {regions.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </form>

      <p
        className="text-center text-body text-muted-foreground"
        aria-live="polite"
      >
        {results.length === 0
          ? "No perks match these filters."
          : `${results.length} ${results.length === 1 ? "perk" : "perks"}`}
      </p>

      {results.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl bg-card p-10 text-center">
          <p className="text-body text-muted-foreground">
            Try another search, category or region.
          </p>
          <Button variant="outline" onClick={clear}>
            Clear filters
          </Button>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-3 @xl/perks:grid-cols-2 @4xl/perks:grid-cols-3 @6xl/perks:grid-cols-4">
            {results.map((p) => (
              <li key={p.key}>
                <PerkCard
                  perk={p}
                  categoryLabel={categoryLabels[p.category] ?? p.category}
                />
              </li>
            ))}
          </ul>
          {category === "all" && <AdUnit adSlot="display-horizontal" />}
        </>
      )}
    </section>
  );
}

function PerkCard({
  perk,
  categoryLabel,
}: {
  perk: Perk;
  categoryLabel: string;
}) {
  const Fallback = iconFor(perk.category);
  return (
    <a
      href={perk.href}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex h-full flex-col gap-4 rounded-2xl bg-card p-5 outline-none transition-colors duration-(--duration-fast) hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-background p-1.5 text-foreground shadow-(--surface-shadow) dark:bg-popover">
          {perk.logo ? (
            <Image
              src={perk.logo}
              alt=""
              width={28}
              height={28}
              className="size-full object-contain"
            />
          ) : (
            <Fallback className="size-5" aria-hidden="true" />
          )}
        </span>
        {perk.isNew && (
          <span className="rounded-full px-2 py-0.5 text-caption font-medium text-primary bg-card">
            New
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1">
        <h3 className="text-body-lg font-medium text-foreground">
          {perk.name}
        </h3>
        <p className="text-caption text-muted-foreground">
          {categoryLabel} · {perk.regionLabel}
        </p>
        {perk.description && (
          <p className="mt-1 text-body text-muted-foreground">
            {perk.description}
          </p>
        )}
      </div>

      {(perk.value || perk.tags.length > 0) && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Details">
          {perk.value && (
            <li className="rounded-full px-2 py-0.5 text-caption font-medium text-foreground bg-card">
              {perk.value.startsWith("$") ? `${perk.value} value` : perk.value}
            </li>
          )}
          {perk.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full px-2 py-0.5 text-caption text-muted-foreground bg-card"
            >
              {tag}
            </li>
          ))}
        </ul>
      )}

      <span className="flex items-center gap-1 text-body font-medium text-primary">
        Get offer
        <ArrowUpRight
          className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          aria-hidden="true"
        />
        <span className="sr-only">(opens in a new tab)</span>
      </span>
    </a>
  );
}
