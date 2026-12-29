"use client";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { ErrorState } from "@/components/site/error-state";

/**
 * The router's default error UI. It replaces only the page that failed, inside its layout, so the
 * header and sidebar stay usable. Retry re-runs loaders and clears cached query errors.
 */
export default function ErrorBoundary({
  error: rawError,
  reset,
}: ErrorComponentProps) {
  const error = rawError as Error & { digest?: string };
  const router = useRouter();
  const queryErrors = useQueryErrorResetBoundary();
  useEffect(() => {
    console.error(error);
  }, [error]);

  const retry = () => {
    queryErrors.reset();
    reset();
    void router.invalidate();
  };

  return (
    <div className="w-full px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-24 lg:px-16">
      <ErrorState variant="error" error={error} reset={retry} />
    </div>
  );
}
