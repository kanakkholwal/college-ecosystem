import { DitherGradient } from "@/components/backgrounds/dither-gradient";
import { cn } from "@/lib/utils";

// Two masks intersected: fade out towards the bottom, and keep a clear oval behind the copy so
// the dots never sit under the title or lede.
const MASK = {
  maskImage:
    "linear-gradient(to bottom, #000 0%, #000 45%, transparent 90%), radial-gradient(ellipse 38% 42% at 50% 46%, transparent 55%, #000 100%)",
  maskComposite: "intersect",
} as const;

/** Faded dither in the accent behind a campus hero; spans the page column, clear behind the copy. */
export function HeroBackdrop({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      style={MASK}
      className={cn(
        "dither-ramp-primary pointer-events-none absolute inset-x-0 top-0 -z-10 h-full overflow-hidden rounded-3xl",
        className
      )}
    >
      <DitherGradient
        tone="cool"
        matrix="bayer8"
        angle={90}
        speed={0.4}
        pixelSize={3}
        className="bg-transparent"
      />
    </div>
  );
}
