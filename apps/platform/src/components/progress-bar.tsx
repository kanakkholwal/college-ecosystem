import { useRouterState } from "@tanstack/react-router";

/** Accent line while the router loads a route; it waits 150ms so fast navigations never flash it. */
export function ProgressBar() {
  const isLoading = useRouterState({ select: (state) => state.isLoading });
  if (!isLoading) return null;
  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      className="fixed inset-x-0 top-0 z-100 h-0.5 animate-[progress-in_200ms_var(--ease-ui-out)_150ms_both] overflow-hidden"
    >
      <div className="h-full w-2/5 animate-[progress-slide_1.1s_var(--ease-ui-out)_infinite] rounded-full bg-linear-to-r from-transparent via-primary to-primary shadow-[0_0_8px_var(--primary)] motion-reduce:w-full motion-reduce:animate-none" />
    </div>
  );
}
