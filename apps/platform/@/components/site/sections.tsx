import { Check } from "lucide-react";
import type React from "react";
import { TopographicLines } from "@/components/backgrounds/topographic-lines";
import {
  CtaSection,
  CtaSectionActions,
  CtaSectionContent,
  CtaSectionDescription,
  CtaSectionNote,
  CtaSectionTitle,
} from "@/components/blocks/cta-section";
import { cn } from "@/lib/utils";

/** Hairline label chip, tilted. At most two per view. */
export function TiltedChip({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex w-fit -rotate-2 items-center gap-2 rounded-md p-0.5 pl-2.5 text-caption font-semibold text-foreground bg-card",
        className
      )}
    >
      <span>{children}</span>
      <span className="rounded-sm bg-background p-1">
        <Check className="size-3.5" aria-hidden="true" />
      </span>
    </span>
  );
}

type PageHeroProps = {
  badge?: React.ReactNode;
  title: string;
  /** Second line of the title, set in the brand colour. */
  accent?: string;
  lede?: string;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
};

export function PageHero({
  badge,
  title,
  accent,
  lede,
  actions,
  aside,
  className,
}: PageHeroProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-10 pt-10 pb-6 sm:pt-16 sm:pb-10",
        aside && "lg:grid-cols-2 lg:items-center",
        className
      )}
    >
      <div className="flex flex-col animate-in fade-in slide-in-from-bottom-2 duration-300">
        {badge && <TiltedChip className="mb-4">{badge}</TiltedChip>}
        <h1 className="text-balance text-heading-lg font-medium text-foreground md:text-display">
          {title}
          {accent && (
            <>
              <br />
              <span className="text-primary">{accent}</span>
            </>
          )}
        </h1>
        {lede && (
          <p className="mt-4 max-w-xl text-pretty text-body text-muted-foreground md:text-body-lg">
            {lede}
          </p>
        )}
        {actions && (
          <div className="mt-8 flex flex-wrap items-center gap-2 sm:gap-4">
            {actions}
          </div>
        )}
      </div>
      {aside && <div className="min-w-0">{aside}</div>}
    </div>
  );
}

type SplitSectionProps = {
  title: string;
  accent?: string;
  description?: string;
  /** Keeps the title column in view while the content scrolls. */
  sticky?: boolean;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

export function SplitSection({
  title,
  accent,
  description,
  sticky = false,
  aside,
  className,
  children,
}: SplitSectionProps) {
  return (
    <div className={cn("relative w-full py-6 sm:py-8 lg:py-10", className)}>
      <div className="flex flex-col gap-10 lg:flex-row lg:gap-20">
        <div className="flex shrink-0 flex-col gap-2 lg:w-110">
          <div
            className={cn(
              "flex flex-col gap-2",
              sticky && "lg:sticky lg:top-32"
            )}
          >
            <h2 className="text-balance text-heading-lg font-medium text-foreground">
              {title}
              {accent && (
                <>
                  <br />
                  <span className="text-primary">{accent}</span>
                </>
              )}
            </h2>
            {description && (
              <p className="max-w-sm text-pretty text-body text-muted-foreground">
                {description}
              </p>
            )}
            {aside && <div className="mt-6">{aside}</div>}
          </div>
        </div>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

type CtaPanelProps = {
  title: string;
  body?: string;
  actions?: React.ReactNode;
  note?: React.ReactNode;
  className?: string;
};

/** Closing call to action: baby-ui CTA Section over a drifting contour map, sized by the page rail. */
export function CtaPanel({
  title,
  body,
  actions,
  note,
  className,
}: CtaPanelProps) {
  return (
    <div
      className={cn(
        "relative isolate overflow-hidden rounded-3xl bg-card",
        className
      )}
    >
      {/* Lines fade out behind the copy so its contrast never depends on the map. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 mask-[radial-gradient(ellipse_at_center,transparent_25%,#000_80%)]"
      >
        <TopographicLines
          tone="primary"
          levels={16}
          speed={0.6}
          className="bg-transparent"
        />
      </div>
      <CtaSection className="bg-transparent [&>div]:max-w-none [&>div]:p-0 [&>div>div]:bg-transparent">
        <CtaSectionContent>
          <CtaSectionTitle>{title}</CtaSectionTitle>
          {body && <CtaSectionDescription>{body}</CtaSectionDescription>}
          {actions && <CtaSectionActions>{actions}</CtaSectionActions>}
          {note && <CtaSectionNote>{note}</CtaSectionNote>}
        </CtaSectionContent>
      </CtaSection>
    </div>
  );
}
