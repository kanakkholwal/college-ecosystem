"use client";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { ErrorState } from "@/components/site/error-state";
import { useEffect } from "react";

export default function ErrorBoundary({
  error: rawError,
  reset,
}: ErrorComponentProps) {
  const error = rawError as Error & { digest?: string };
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="py-6 md:py-10">
      <ErrorState variant="error" error={error} reset={reset} />
    </div>
  );
}
