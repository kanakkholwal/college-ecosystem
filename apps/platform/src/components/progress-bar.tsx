import { useRouterState } from "@tanstack/react-router";

/** Indeterminate bar shown while the router is loading a route. */
export function ProgressBar() {
  const isLoading = useRouterState({ select: (state) => state.isLoading });
  if (!isLoading) return null;
  return (
    <div
      role="progressbar"
      aria-label="Loading"
      className="fixed inset-x-0 top-0 z-100 h-1 overflow-hidden"
    >
      <div className="h-full w-1/3 animate-[progress-slide_1s_ease-in-out_infinite] bg-primary" />
    </div>
  );
}
