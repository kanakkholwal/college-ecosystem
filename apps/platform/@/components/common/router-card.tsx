import { ArrowRight, ArrowUpRight, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "~/lib/router";

type RouterCardLink = {
  href: string;
  title: string;
  description: string;
  external?: boolean;
  Icon: React.FC<React.SVGProps<SVGSVGElement>>;
  disabled?: boolean;
};

interface RouterCardProps extends RouterCardLink {
  style?: React.CSSProperties;
  className?: string;
}

function RouterCard({
  href,
  title,
  description,
  external = false,
  Icon,
  style,
  disabled,
  className,
}: RouterCardProps) {
  const TrailingIcon = disabled ? Lock : external ? ArrowUpRight : ArrowRight;
  const body = (
    <>
      <div className="flex w-full items-start justify-between gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 group-hover:text-primary bg-background shadow-(--surface-shadow) dark:bg-popover">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <TrailingIcon
          className={cn(
            "size-4 text-muted-foreground",
            !disabled &&
              "transition-transform duration-150 group-hover:translate-x-0.5"
          )}
          aria-hidden="true"
        />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="flex flex-wrap items-center gap-2 text-body-lg font-medium text-foreground">
          {title}
          {disabled && (
            <span className="rounded-full px-2 text-caption font-medium text-muted-foreground bg-background shadow-(--surface-shadow) dark:bg-popover">
              Coming soon
            </span>
          )}
        </h3>
        <p className="text-pretty text-body text-muted-foreground">
          {description}
        </p>
        {external && !disabled && (
          <span className="sr-only">(opens in a new tab)</span>
        )}
      </div>
    </>
  );

  const base = "group flex h-full flex-col gap-4 rounded-2xl bg-card p-5";

  if (disabled) {
    return (
      <div
        aria-disabled="true"
        style={style}
        className={cn(
          base,
          "cursor-not-allowed bg-muted dark:bg-muted",
          className
        )}
      >
        {body}
      </div>
    );
  }

  return (
    <Link
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      style={style}
      className={cn(
        base,
        "outline-none transition-colors duration-200 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      {body}
    </Link>
  );
}

RouterCard.displayName = "RouterCard";

export { RouterCard, type RouterCardLink, type RouterCardProps };
