"use client";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { ReportProblemButton } from "@/components/common/feedback/report-problem-button";
import { TiltedChip } from "@/components/site/sections";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/utils/link";
import { RotateCw } from "lucide-react";
import { useEffect } from "react";

export default function CourseError({
  error: rawError,
  reset,
}: ErrorComponentProps) {
  const error = rawError as Error & { digest?: string };
  useEffect(() => {
    console.error("Syllabus page error:", error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-start px-4 py-16">
      <TiltedChip>Syllabus error</TiltedChip>
      <h1 className="mt-4 text-balance text-heading-lg font-medium text-foreground md:text-display">
        This course
        <br />
        <span className="text-primary">didn't load</span>
      </h1>
      <p className="mt-3 text-pretty text-body text-muted-foreground md:text-body-lg">
        The course service didn't respond. Try again, or search for another
        course.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="default" onClick={reset}>
          <RotateCw />
          Try again
        </Button>
        <ButtonLink href="/syllabus" variant="outline">
          Back to syllabus
        </ButtonLink>
        <ReportProblemButton error={error} />
      </div>
      {error.digest && (
        <p className="mt-6 text-caption text-muted-foreground">
          Reference {error.digest}
        </p>
      )}
    </div>
  );
}
