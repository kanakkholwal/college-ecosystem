import { ClientOnly } from "@tanstack/react-router";
import { type ComponentType, type ReactNode, lazy, Suspense } from "react";

/** Drop-in for `next/dynamic`: `ssr: false` renders only after hydration. */
export function dynamic<P extends object>(
  loader: () => Promise<{ default: ComponentType<P> }>,
  options?: { loading?: () => ReactNode; ssr?: boolean }
) {
  const Component = lazy(loader);
  return function Dynamic(props: P) {
    const fallback = options?.loading?.() ?? null;
    const element = (
      <Suspense fallback={fallback}>
        <Component {...props} />
      </Suspense>
    );
    if (options?.ssr !== false) return element;
    return <ClientOnly fallback={fallback}>{element}</ClientOnly>;
  };
}
