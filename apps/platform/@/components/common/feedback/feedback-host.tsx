"use client";

import { MessageSquareText } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { openFeedback, useFeedbackState } from "~/lib/feedback/store";

const loadDrawer = () => import("./feedback-dialog");
const FeedbackDrawer = lazy(loadDrawer);

/** The floating "Feedback" button plus the drawer it opens; mounted once in the root shell. */
export function FeedbackHost() {
  const { open } = useFeedbackState();
  // Stays mounted after the first open so the close animation can play.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (open) setLoaded(true);
  }, [open]);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        roundness="full"
        aria-label="Send feedback"
        aria-haspopup="dialog"
        onClick={() => openFeedback()}
        onPointerEnter={loadDrawer}
        onFocus={loadDrawer}
        className={cn(
          "fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 shadow-(--overlay-shadow) max-md:size-10 max-md:px-0 md:right-6 md:bottom-6",
          // Sticky action bars (course editor, chat composer) carry data-floating-bar; sit above them.
          "[body:has([data-floating-bar])_&]:bottom-[calc(5.5rem+env(safe-area-inset-bottom))]",
          "print:hidden"
        )}
      >
        <MessageSquareText aria-hidden="true" />
        <span className="max-md:sr-only">Feedback</span>
      </Button>
      {(open || loaded) && (
        <Suspense fallback={null}>
          <FeedbackDrawer />
        </Suspense>
      )}
    </>
  );
}
