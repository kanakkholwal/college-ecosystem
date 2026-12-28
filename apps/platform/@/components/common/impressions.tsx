"use client";

import { usePathname } from "~/lib/router";
import { useEffect, useSyncExternalStore } from "react";

/** `settled` with a null count means the live total could not be read: hide it, never guess. */
export type ImpressionsSnapshot = { count: number | null; settled: boolean };

const PENDING: ImpressionsSnapshot = { count: null, settled: false };
let snapshot = PENDING;
const listeners = new Set<() => void>();
let lastPath: string | null = null;

function emit(next: ImpressionsSnapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

function record(path: string) {
  // Strict Mode, and subscribers that mount late (the homepage stats band streams in), would
  // record the same view again; a new view is a change of path.
  if (lastPath === path) return;
  lastPath = path;
  fetch("/api/impressions", { method: "POST", cache: "no-store" })
    .then((res) =>
      res.ok ? (res.json() as Promise<{ count?: number } | null>) : null
    )
    .then((data) => {
      // A failed read keeps the last real total from an earlier view, if any.
      const count = typeof data?.count === "number" ? data.count : null;
      emit({ count: count ?? snapshot.count, settled: true });
    })
    .catch(() => emit({ count: snapshot.count, settled: true }));
}

/** Live impressions total, shared by every subscriber; each client navigation counts as one view. */
export function useImpressions(): ImpressionsSnapshot {
  const pathname = usePathname();
  useEffect(() => {
    record(pathname);
  }, [pathname]);
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
    () => PENDING
  );
}
