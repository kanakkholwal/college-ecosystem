"use client";

import { MessageSquareWarning } from "lucide-react";
import {
  Button,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button";
import { errorContext, openFeedback } from "~/lib/feedback/store";

type ReportProblemButtonProps = {
  error?: unknown;
  /** Stable code for the failure (an auth error code, a section name); defaults to the error's own fields. */
  code?: string;
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

/** Opens the feedback form prefilled with this error, for screens that shouldn't auto-open it. */
export function ReportProblemButton({
  error,
  code,
  label = "Report this problem",
  variant = "ghost",
  size,
  className,
}: ReportProblemButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      aria-haspopup="dialog"
      onClick={() =>
        openFeedback({ type: "bug", context: errorContext(error, code) })
      }
    >
      <MessageSquareWarning aria-hidden="true" />
      {label}
    </Button>
  );
}
