"use client";

import { MessageSquareText } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { openFeedback, useFeedbackState } from "~/lib/feedback/store";

const loadDialog = () => import("./feedback-dialog");
const FeedbackDialog = lazy(loadDialog);

/** The floating "Send feedback" button plus the form it opens; mounted once in the root shell. */
export function FeedbackHost() {
  const { open } = useFeedbackState();
  // Stays mounted after the first open so the close animation can play.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (open) setLoaded(true);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Send feedback"
        aria-haspopup="dialog"
        onClick={() => openFeedback()}
        onPointerEnter={loadDialog}
        onFocus={loadDialog}
        className={cn(
          "fixed right-4 z-40 inline-flex items-center justify-center gap-2 rounded-full bg-popover text-body font-medium text-foreground shadow-(--overlay-shadow) outline-none",
          "bottom-[calc(1rem+env(safe-area-inset-bottom))] size-11 md:right-6 md:bottom-6 md:size-auto md:h-10 md:px-4",
          // Sticky action bars (course editor, chat composer) carry data-floating-bar; sit above them.
          "[body:has([data-floating-bar])_&]:bottom-[calc(5.5rem+env(safe-area-inset-bottom))]",
          "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          "motion-safe:transition-[background-color,bottom,scale] motion-safe:active:scale-95",
          "print:hidden"
        )}
      >
        <MessageSquareText className="size-4.5 md:size-4" aria-hidden="true" />
        <span className="hidden md:inline">Feedback</span>
      </button>
      {(open || loaded) && (
        <Suspense fallback={null}>
          <FeedbackDialog />
        </Suspense>
      )}
    </>
  );
}
