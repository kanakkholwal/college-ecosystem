"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  DoorOpen,
  GraduationCap,
  Home,
  LogIn,
  RotateCw,
} from "lucide-react";
import { useEffect } from "react";
import { ReportProblemButton } from "@/components/common/feedback/report-problem-button";
import { LostBlock } from "@/components/illustrations/lost-block";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { autoOpenFeedback, errorContext } from "~/lib/feedback/store";
import { Link } from "~/lib/router";
import { appConfig } from "~/project.config";

const popular = [
  { title: "Results", href: "/results", Icon: GraduationCap },
  { title: "Syllabus", href: "/syllabus", Icon: BookOpen },
  {
    title: "Classroom finder",
    href: "/classroom-availability",
    Icon: DoorOpen,
  },
  { title: "Time tables", href: "/schedules", Icon: CalendarDays },
];

type ErrorStateProps = {
  variant: "404" | "403" | "error";
  error?: unknown;
  reset?: () => void;
  className?: string;
};

export function ErrorState({
  variant,
  error: rawError,
  reset,
  className,
}: ErrorStateProps) {
  const error = rawError as (Error & { digest?: string }) | undefined;
  // 403 reads like a 404: a dead end with ways out, not a crash, so it skips the error report.
  const forbidden = variant === "403";
  const notFound = variant === "404" || forbidden;
  const hasDetails = !notFound && (error?.digest || error?.message);

  useEffect(() => {
    if (!notFound) autoOpenFeedback(errorContext(error));
  }, [notFound, error]);

  const goBack = () => {
    if (window.history.length > 1) window.history.back();
    else window.location.assign("/");
  };

  return (
    <div
      className={cn(
        "grid w-full grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center lg:gap-16",
        className
      )}
    >
      <div className="flex flex-col gap-10 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="flex flex-col items-start">
          <span className="mb-4 w-fit -rotate-2 rounded-md bg-background px-2.5 py-1 text-caption font-semibold tabular-nums text-foreground">
            {forbidden
              ? "Error 403"
              : notFound
                ? "Error 404"
                : "Unexpected error"}
          </span>

          <h1 className="text-balance text-heading-lg font-medium text-foreground md:text-display">
            {forbidden ? (
              <>
                Not open to <span className="text-primary">your account</span>
              </>
            ) : notFound ? (
              <>
                This page is <span className="text-primary">missing</span>
              </>
            ) : (
              <>
                Something <span className="text-primary">went wrong</span>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-xl text-pretty text-body text-muted-foreground md:text-body-lg">
            {forbidden
              ? "This page is for a different role, like students or admins. Sign in with an account that has access, or pick another page."
              : notFound
                ? "The link may be mistyped, or the page has moved."
                : "The page failed to load. Try again, or head back home."}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-2 sm:gap-3">
            {notFound ? (
              <>
                <ButtonLink variant="default" href="/">
                  <Home aria-hidden="true" />
                  Home
                </ButtonLink>
                {forbidden ? (
                  <ButtonLink variant="outline" href="/auth/sign-in">
                    <LogIn aria-hidden="true" />
                    Use another account
                  </ButtonLink>
                ) : (
                  <Button variant="outline" onClick={goBack}>
                    <ArrowLeft aria-hidden="true" />
                    Go back
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button
                  variant="default"
                  onClick={() => (reset ? reset() : window.location.reload())}
                >
                  <RotateCw aria-hidden="true" />
                  Try again
                </Button>
                <ButtonLink variant="outline" href="/">
                  <Home aria-hidden="true" />
                  Home
                </ButtonLink>
                <ReportProblemButton error={error} />
              </>
            )}
          </div>

          {hasDetails && (
            <details className="group mt-6 w-full max-w-xl">
              <summary className="w-fit cursor-pointer list-none rounded-md text-body text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Show error details</span>
                <span className="hidden group-open:inline">
                  Hide error details
                </span>
              </summary>
              <dl className="mt-3 flex flex-col gap-2 rounded-lg bg-muted px-3 py-2.5 text-caption text-foreground">
                {error?.digest && (
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-muted-foreground">Digest</dt>
                    <dd className="break-all">{error.digest}</dd>
                  </div>
                )}
                {error?.message && (
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-muted-foreground">Message</dt>
                    <dd className="break-all">{error.message}</dd>
                  </div>
                )}
              </dl>
            </details>
          )}
        </div>

        {notFound && (
          <section
            className="flex flex-col gap-3"
            aria-labelledby="error-popular"
          >
            <h2
              id="error-popular"
              className="text-body font-medium text-muted-foreground"
            >
              Popular pages
            </h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {popular.map(({ title, href, Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="group flex items-center gap-3 rounded-xl bg-card p-2.5 pr-3 outline-none transition-[border-color,box-shadow] duration-200 ease-craft hover:border-border-strong hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-background text-muted-foreground transition-colors duration-200 group-hover:text-primary bg-background shadow-(--surface-shadow) dark:bg-popover">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-body font-medium text-foreground">
                      {title}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-craft group-hover:translate-x-0.5"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="text-body text-muted-foreground">
          Still stuck?{" "}
          <a
            href={`${appConfig.githubRepo}/issues`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            Report it on GitHub
          </a>
        </p>
      </div>

      <div className="hidden min-w-0 items-center justify-center lg:flex">
        <LostBlock className="max-h-112 max-w-sm" />
      </div>
    </div>
  );
}
