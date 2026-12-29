import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePathname } from "~/lib/router";

// Decision (product): until AdSense approves the site, horizontal ad slots show one of these.
// They're the platform author's own free tools, so the card says so instead of passing as an ad.
const PRODUCTS = [
  {
    name: "Orbit",
    pitch:
      "Compress PDFs and convert images for portal uploads, without uploading them anywhere.",
    href: "https://orbit.nexonauts.com/",
  },
  {
    name: "Glyphtex",
    pitch:
      "Write lab reports and papers in LaTeX in your browser, even offline.",
    href: "https://glyphtex.nexonauts.com/",
  },
  {
    name: "Recast",
    pitch:
      "Record a project demo that zooms where you click and cuts the pauses for you.",
    href: "https://recast.li/",
  },
  {
    name: "Baby UI",
    pitch:
      "Animated, accessible React and Svelte components you own as source.",
    href: "https://baby-ui.nexonauts.com/",
  },
] as const;

const UTM =
  "utm_source=app.nith.eu.org&utm_medium=house_ad&utm_campaign=nexonauts";

// Picked from the path, not at random, so the server and the browser render the same card.
function pick(path: string) {
  let hash = 0;
  for (const c of path) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return PRODUCTS[hash % PRODUCTS.length];
}

export function HouseAd({ className }: { className?: string }) {
  const product = pick(usePathname());
  return (
    <aside
      aria-label="From the maker of this platform"
      className={cn(
        "relative flex items-center gap-4 rounded-2xl bg-card p-4 transition-colors duration-(--duration-fast) hover:bg-muted/70",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-xl bg-background text-body font-semibold text-foreground shadow-(--surface-shadow)"
      >
        {product.name[0]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-caption text-muted-foreground">
          From the student who built this platform · free and open source
        </p>
        <p className="text-body text-foreground">
          <a
            href={`${product.href}?${UTM}`}
            target="_blank"
            rel="noopener"
            className="font-medium outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {product.name}
          </a>
          <span className="text-muted-foreground"> · {product.pitch}</span>
        </p>
      </div>
      <ArrowUpRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </aside>
  );
}
