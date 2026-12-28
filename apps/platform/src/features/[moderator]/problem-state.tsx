"use client";

import { useParams } from "@tanstack/react-router";
import {
  ArrowLeft,
  Compass,
  LayoutDashboard,
  RotateCw,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ReportProblemButton } from "@/components/common/feedback/report-problem-button";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { autoOpenFeedback, errorContext } from "~/lib/feedback/store";
import { appConfig } from "~/project.config";

type ProblemStateProps = {
  variant: "error" | "404";
  error?: unknown;
  reset?: () => void;
};

/** Error and 404 panel for dashboard pages; renders inside the shell so navigation stays. */
export function ProblemState({
  variant,
  error: raw,
  reset,
}: ProblemStateProps) {
  const { moderator } = useParams({ strict: false }) as { moderator?: string };
  const error = raw as (Error & { digest?: string }) | undefined;
  const notFound = variant === "404";
  const details = !notFound
    ? [error?.message, error?.digest && `Digest: ${error.digest}`]
        .filter(Boolean)
        .join("\n")
    : "";
  const [copied, setCopied] = useState(false);
  const Icon = notFound ? Compass : TriangleAlert;

  useEffect(() => {
    if (!notFound) autoOpenFeedback(errorContext(error));
  }, [notFound, error]);

  const goBack = () => {
    if (window.history.length > 1) window.history.back();
    else window.location.assign(moderator ? `/${moderator}` : "/");
  };

  return (
    <section
      role={notFound ? undefined : "alert"}
      aria-labelledby="problem-title"
      className="mx-auto w-full max-w-xl py-10 md:py-16"
    >
      <div className="rounded-2xl bg-card p-1">
        <div className="flex flex-col items-center rounded-xl bg-background px-6 py-10 text-center dark:bg-popover">
          <span
            className={cn(
              "grid size-12 place-items-center rounded-xl",
              notFound
                ? "bg-card text-muted-foreground"
                : "bg-destructive/10 text-destructive"
            )}
          >
            <Icon className="size-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-caption font-medium text-muted-foreground">
            {notFound ? "404" : "Something broke"}
          </p>
          <h1
            id="problem-title"
            className="mt-1 text-balance text-heading-sm font-medium text-foreground"
          >
            {notFound ? "This page doesn't exist" : "This page couldn't load"}
          </h1>
          <p className="mt-2 max-w-sm text-pretty text-body text-muted-foreground">
            {notFound
              ? "The link may be old, or the page may need a role you don't have."
              : "The rest of the dashboard still works. Try again, or head back."}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {!notFound && reset && (
              <Button onClick={reset}>
                <RotateCw />
                Try again
              </Button>
            )}
            <ButtonLink
              href={moderator ? `/${moderator}` : "/"}
              variant={notFound ? "default" : "outline"}
            >
              <LayoutDashboard />
              Dashboard
            </ButtonLink>
            <Button variant="ghost" onClick={goBack}>
              <ArrowLeft />
              Go back
            </Button>
            {!notFound && <ReportProblemButton error={error} />}
          </div>
        </div>

        {details && (
          <details className="group px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md text-body text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">Show error details</span>
              <span className="hidden group-open:inline">
                Hide error details
              </span>
            </summary>
            <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-background p-3 text-caption text-foreground dark:bg-popover">
              {details}
            </pre>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
              <button
                type="button"
                className="rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                onClick={async () => {
                  await navigator.clipboard.writeText(details);
                  setCopied(true);
                }}
              >
                {copied ? "Copied" : "Copy details"}
              </button>
              <a
                href={`${appConfig.githubRepo}/issues`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                Report it on GitHub
              </a>
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
