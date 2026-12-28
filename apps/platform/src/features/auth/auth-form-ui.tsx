"use client";

import {
  CircleAlert,
  CircleCheck,
  Info,
  type LucideIcon,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FieldSeparator } from "@/components/ui/field";
import type { PasswordRule } from "@/components/ui/password-input";
import type { ActionButtonProps } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { authClient } from "~/auth/client";
import { type AuthErrorInfo, getAuthError } from "~/auth/errors";
import { Link, useSearchParams } from "~/lib/router";
import { orgConfig } from "~/project.config";

export const EMAIL_PLACEHOLDER = `23bec001${orgConfig.mailSuffix}`;

/** Same-origin path to return to after auth; anything else (or an /auth page) falls back to home. */
export function safeNext(raw: string | null | undefined): string {
  if (!raw?.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/";
  }
  if (raw === "/auth" || raw.startsWith("/auth/")) return "/";
  return raw;
}

export function useNextPath(): string {
  const searchParams = useSearchParams();
  return safeNext(searchParams.get("next"));
}

/** Appends `?next=` only when it isn't home, so auth links stay clean. */
export function withNext(href: string, next: string): string {
  if (next === "/") return href;
  const sep = href.includes("?") ? "&" : "?";
  return `${href}${sep}next=${encodeURIComponent(next)}`;
}

/** Mirrors `passwordSchema` in ~/constants so the checklist and the validator agree. */
export const NEW_PASSWORD_RULES: PasswordRule[] = [
  { id: "length", label: "8+ characters", test: (p) => p.length >= 8 },
  {
    id: "case",
    label: "Mixed case",
    test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p),
  },
  { id: "number", label: "A number", test: (p) => /\d/.test(p) },
];

/** Lays the rule checklist out in one row so new-password forms stay one screen tall. */
export const RULES_ROW_CLASS = "[&_ul]:grid-cols-3";

type AlertTone = "destructive" | "success" | "info" | "warning";

const TONE: Record<
  AlertTone,
  { tile: string; icon: string; glyph: LucideIcon }
> = {
  destructive: {
    tile: "bg-destructive/5 dark:bg-destructive/10",
    icon: "text-destructive",
    glyph: CircleAlert,
  },
  success: {
    tile: "bg-success/5 dark:bg-success/10",
    icon: "text-success",
    glyph: CircleCheck,
  },
  info: {
    tile: "bg-info/5 dark:bg-info/10",
    icon: "text-info",
    glyph: Info,
  },
  warning: {
    tile: "bg-warning/5 dark:bg-warning/10",
    icon: "text-warning",
    glyph: TriangleAlert,
  },
};

/** Form-level message tile; errors use role=alert so screen readers announce them at once. */
export function AuthAlert({
  error,
  tone = "destructive",
  className,
}: {
  error: AuthErrorInfo | null;
  tone?: AlertTone;
  className?: string;
}) {
  if (!error) return null;
  const t = TONE[tone];
  const Glyph = t.glyph;
  return (
    <div
      role={tone === "destructive" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-xl p-3 text-body", t.tile, className)}
    >
      <Glyph className={cn("mt-0.5 size-4 shrink-0", t.icon)} aria-hidden />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium text-foreground">{error.title}</p>
        {error.description && (
          <p className="text-pretty text-muted-foreground">
            {error.description}
          </p>
        )}
        {error.action && (
          <Link
            href={error.action.href}
            className="w-fit rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {error.action.label}
          </Link>
        )}
      </div>
    </div>
  );
}

export function SubmitButton({
  pending,
  pendingLabel,
  children,
  className,
  ...props
}: ActionButtonProps & { pending: boolean; pendingLabel: string }) {
  return (
    <Button
      type="submit"
      loading={pending}
      loadingLabel={pendingLabel}
      className={cn("w-full", className)}
      {...props}
    >
      {children}
    </Button>
  );
}

export function OrgEmailNote({ children }: { children?: React.ReactNode }) {
  return (
    <p className="flex gap-2 text-caption text-muted-foreground">
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>
        {children ?? (
          <>
            Use your{" "}
            <span className="font-medium text-foreground">
              {orgConfig.mailSuffix}
            </span>{" "}
            account, not a personal Gmail.
          </>
        )}
      </span>
    </p>
  );
}

export function AuthDivider({ label }: { label: string }) {
  return <FieldSeparator className="my-0">{label}</FieldSeparator>;
}

/** Ticks a resend cooldown down to zero, one second at a time. */
export function useCooldown() {
  const [seconds, setSeconds] = React.useState(0);
  React.useEffect(() => {
    if (seconds <= 0) return;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);
  return [seconds, setSeconds] as const;
}

/** Moves focus to a success panel once it renders, so screen readers read it. */
export function useFocusOnShow<T extends HTMLElement>(shown: boolean) {
  const ref = React.useRef<T>(null);
  React.useEffect(() => {
    if (shown) ref.current?.focus();
  }, [shown]);
  return ref;
}

/** Starts Google OAuth; stays pending while the browser leaves for Google. */
export function GoogleButton({
  next,
  label,
  disabled,
  onStart,
  onError,
}: {
  next: string;
  label: string;
  disabled?: boolean;
  onStart?: () => void;
  onError?: (error: AuthErrorInfo) => void;
}) {
  const [pending, setPending] = React.useState(false);

  // Coming back from Google with the Back button restores this page from bfcache, still pending.
  React.useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) setPending(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function handleClick() {
    if (pending) return;
    setPending(true);
    onStart?.();
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: next,
        // Failures land on the error page with `next` kept, so "Try again" resumes the same trip.
        errorCallbackURL: withNext("/auth/error", next),
      });
      if (res?.error) {
        setPending(false);
        onError?.(getAuthError(res.error));
      }
    } catch {
      setPending(false);
      onError?.(getAuthError(null));
    }
  }

  return (
    <Button
      type="button"
      variant="dark"
      className="w-full"
      disabled={disabled}
      loading={pending}
      loadingLabel="Opening Google..."
      onClick={handleClick}
    >
      <span className="flex size-5 items-center justify-center rounded-sm bg-fixed-light">
        <Icon name="google:colored" className="size-3.5" />
      </span>
      {label}
    </Button>
  );
}
