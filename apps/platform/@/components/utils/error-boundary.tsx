"use client";

import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { AlertCircle, RefreshCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode, Suspense } from "react";
import { Button } from "@/components/ui/button";

type FallbackRender = (props: { error: Error; retry: () => void }) => ReactNode;

interface ErrorBoundaryProps {
  children: ReactNode;
  /** A node, or a render function that gets the error and a `retry` that re-mounts the section. */
  fallback?: ReactNode | FallbackRender;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface BoundaryProps extends ErrorBoundaryProps {
  /** The boundary resets when any of these change, e.g. the path after a navigation. */
  resetKeys?: unknown[];
  onReset?: () => void;
}

/** Shown in place of a section that failed; the rest of the page keeps working. */
export function SectionErrorFallback({ retry }: { retry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-card p-5"
    >
      <AlertCircle
        className="size-5 shrink-0 text-destructive"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium text-foreground">
          This section didn't load
        </p>
        <p className="text-caption text-muted-foreground">
          The rest of the page still works.
        </p>
      </div>
      {retry && (
        <Button variant="outline" size="sm" onClick={retry}>
          <RefreshCcw aria-hidden="true" />
          Try again
        </Button>
      )}
    </div>
  );
}

const keysChanged = (a: unknown[] = [], b: unknown[] = []) =>
  a.length !== b.length || a.some((value, i) => !Object.is(value, b[i]));

/** Catches render and data errors below it so they replace only this section. */
export class GracefullyDegradingErrorBoundary extends Component<
  BoundaryProps,
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[section error]", error);
    this.props.onError?.(error, errorInfo);
  }

  componentDidUpdate(prev: BoundaryProps) {
    if (this.state.error && keysChanged(prev.resetKeys, this.props.resetKeys)) {
      this.retry();
    }
  }

  retry = () => {
    this.props.onReset?.();
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const { fallback } = this.props;
    if (typeof fallback === "function") {
      return fallback({ error, retry: this.retry });
    }
    return fallback ?? <SectionErrorFallback retry={this.retry} />;
  }
}

// Retry also clears React Query's cached error, or a suspense query would throw it again.
function ResettingBoundary(props: ErrorBoundaryProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <GracefullyDegradingErrorBoundary
          {...props}
          resetKeys={[pathname]}
          onReset={reset}
        />
      )}
    </QueryErrorResetBoundary>
  );
}

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <ResettingBoundary {...props} />;
}

interface ErrorBoundaryWithSuspenseProps extends ErrorBoundaryProps {
  loadingFallback?: ReactNode;
}

/** A section with its own loading state and error UI: wrap each independently loaded block in one. */
export function ErrorBoundaryWithSuspense({
  loadingFallback = null,
  ...props
}: ErrorBoundaryWithSuspenseProps) {
  return (
    <ResettingBoundary {...props}>
      <Suspense fallback={loadingFallback}>{props.children}</Suspense>
    </ResettingBoundary>
  );
}

export { ErrorBoundaryWithSuspense as SectionBoundary };
