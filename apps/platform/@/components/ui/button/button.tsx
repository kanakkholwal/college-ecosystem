import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import {
  type ButtonRoundness,
  type ButtonSize,
  type ButtonVariant,
  button,
  buttonFace,
  isIconSize,
} from "./variants";

const faceStyles = buttonFace();

type Base = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** `full` makes a pill; the default keeps the size's ladder radius. */
  roundness?: ButtonRoundness;
  loading?: boolean;
  loadingLabel?: string;
  children?: ReactNode;
  className?: string;
};

export type ButtonProps = Base &
  (
    | ({ href: string } & Omit<
        AnchorHTMLAttributes<HTMLAnchorElement>,
        keyof Base
      >)
    | ({ href?: undefined } & Omit<
        ButtonHTMLAttributes<HTMLButtonElement>,
        keyof Base
      >)
  );

function Faces({
  loading,
  loadingLabel,
  size,
  children,
}: Required<Pick<Base, "loading">> & Base) {
  return (
    <span className={faceStyles.wrap()}>
      <span
        className={faceStyles.face()}
        data-on={!loading}
        aria-hidden={loading}
      >
        {children}
      </span>
      <span
        className={faceStyles.face()}
        data-on={loading}
        aria-hidden={!loading}
      >
        <Spinner spinning={loading} />
        {isIconSize(size) ? (
          <span className="sr-only">{loadingLabel}</span>
        ) : (
          loadingLabel
        )}
      </span>
    </span>
  );
}

function Spinner({ spinning }: { spinning: boolean }) {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden
      className="size-3.5 [animation:spin_850ms_linear_infinite] motion-reduce:animate-none"
      style={{ animationPlayState: spinning ? "running" : "paused" }}
    >
      <circle
        cx="6"
        cy="6"
        r="4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.22"
      />
      <path
        d="M10.5 6A4.5 4.5 0 0 0 6 1.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Button(props: ButtonProps) {
  // Defaulted here, not only in tv(), so `data-variant` is always written for nested parts to read.
  const {
    variant = "default",
    size,
    roundness,
    loading = false,
    loadingLabel = "Loading…",
    children,
    className,
    ...rest
  } = props;

  const classes = cn(button({ variant, size, roundness }), className);
  const face = (
    <Faces loading={loading} loadingLabel={loadingLabel} size={size}>
      {children}
    </Faces>
  );

  if (rest.href !== undefined) {
    const anchor = rest as AnchorHTMLAttributes<HTMLAnchorElement>;
    return (
      <a
        data-slot="button"
        {...anchor}
        href={loading ? undefined : anchor.href}
        role={loading ? "link" : undefined}
        tabIndex={loading ? 0 : anchor.tabIndex}
        className={classes}
        aria-busy={loading || undefined}
        aria-disabled={loading || undefined}
        data-variant={variant}
        data-size={size}
        onClick={(e) => {
          if (loading) return e.preventDefault();
          anchor.onClick?.(e);
        }}
        onKeyDown={(e) => {
          // Anchors don't activate on Space natively; the spec requires that they do.
          if (e.key === " ") {
            e.preventDefault();
            e.currentTarget.click();
          }
          anchor.onKeyDown?.(e);
        }}
      >
        {face}
      </a>
    );
  }

  const btn = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button
      data-slot="button"
      {...btn}
      type={btn.type ?? "button"}
      className={classes}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      data-variant={variant}
      data-size={size}
      onClick={(e) => {
        if (loading) return e.preventDefault();
        btn.onClick?.(e);
      }}
    >
      {face}
    </button>
  );
}
