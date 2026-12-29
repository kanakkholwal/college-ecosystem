"use client";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { ReportProblemButton } from "@/components/common/feedback/report-problem-button";
import { TiltedChip } from "@/components/site/sections";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/utils/link";
import { RotateCw } from "lucide-react";
import { useEffect } from "react";

export default function ErrorBoundary({
  error: rawError,
  reset,
}: ErrorComponentProps) {
  const error = rawError as Error & { digest?: string };
  useEffect(() => {
    console.error("Polls page error:", error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-start py-16">
      <TiltedChip>Polls error</TiltedChip>
      <h1 className="mt-4 text-balance text-heading-lg font-medium text-foreground md:text-display">
        This page
        <br />
        <span className="text-primary">didn't load</span>
      </h1>
      <p className="mt-3 text-pretty text-body text-muted-foreground md:text-body-lg">
        Try again. If it keeps failing, go back to the polls list and open the
        poll from there.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="default" onClick={reset}>
          <RotateCw />
          Try again
        </Button>
        <ButtonLink href="/polls" variant="outline">
          Back to polls
        </ButtonLink>
        <ReportProblemButton error={error} />
      </div>
      {error.digest && (
        <p className="mt-6 text-caption text-muted-foreground">
          Reference: {error.digest}
        </p>
      )}
    </div>
  );
}
