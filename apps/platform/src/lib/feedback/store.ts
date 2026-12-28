import { useSyncExternalStore } from "react";
import type { FeedbackErrorContext, FeedbackType } from "./shared";

export type { FeedbackErrorContext, FeedbackType };

export type FeedbackRequest = {
  type?: FeedbackType;
  context?: FeedbackErrorContext;
  /** Opened by an error screen rather than by the person. */
  auto?: boolean;
};

type FeedbackState = { open: boolean; request: FeedbackRequest; id: number };

const CLOSED: FeedbackState = { open: false, request: {}, id: 0 };
let state = CLOSED;
const listeners = new Set<() => void>();

function setState(next: FeedbackState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Opens the site-wide feedback form, optionally prefilled with a type and error details. */
export function openFeedback(request: FeedbackRequest = {}) {
  setState({ open: true, request, id: state.id + 1 });
}

export function closeFeedback() {
  if (state.open) setState({ ...state, open: false });
}

export function useFeedbackState(): FeedbackState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => CLOSED
  );
}

type ErrorLike = { name?: string; message?: string; digest?: string };

/** Pulls the reportable fields out of whatever an error boundary caught. */
export function errorContext(
  error: unknown,
  code?: string
): FeedbackErrorContext {
  const e = (error ?? {}) as ErrorLike;
  return {
    code,
    message: typeof e.message === "string" ? e.message : undefined,
    digest: typeof e.digest === "string" ? e.digest : undefined,
    path:
      typeof window === "undefined"
        ? undefined
        : window.location.pathname + window.location.search,
  };
}

// Deploy skew and dropped connections: a reload fixes them, so they aren't worth a report prompt.
const NOT_A_BUG =
  /dynamically imported module|importing a module script failed|chunkloaderror|loading chunk \d+ failed/i;

/**
 * Opens the form for an unexpected failure, at most once per error and path per browser
 * session. Skipped when storage is blocked (the cap can't hold) or the form is already open.
 */
export function autoOpenFeedback(context: FeedbackErrorContext) {
  if (typeof window === "undefined" || state.open || !navigator.onLine) return;
  if (context.message && NOT_A_BUG.test(context.message)) return;
  const path = context.path ?? window.location.pathname;
  const code =
    context.code ??
    context.digest ??
    (context.message ?? "unknown").slice(0, 80);
  const key = `feedback:auto:${code}:${path.split("?")[0]}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {
    return;
  }
  openFeedback({ type: "bug", context: { ...context, path }, auto: true });
}
