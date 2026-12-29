"use client";

import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { voteSpacePostFn } from "~/actions/spaces";

type Vote = -1 | 0 | 1;

/**
 * Up and down votes with an optimistic score; tapping the active arrow takes the vote back.
 * Only the upvote uses the accent: with a red accent a red downvote would read as the same state.
 */
export function VoteControl({
  postId,
  score,
  myVote,
  className,
}: {
  postId: string;
  score: number;
  myVote: Vote;
  className?: string;
}) {
  const [state, setState] = useState({ score, vote: myVote });
  const [busy, setBusy] = useState(false);

  const cast = async (value: Vote) => {
    if (busy) return;
    const next: Vote = state.vote === value ? 0 : value;
    const before = state;
    setState({ score: state.score - state.vote + next, vote: next });
    setBusy(true);
    try {
      const result = await voteSpacePostFn({ data: { postId, value: next } });
      if (result.ok) setState({ score: result.data.score, vote: next });
      else {
        setState(before);
        toast.error(result.error);
      }
    } catch {
      setState(before);
      toast.error("Couldn't save your vote");
    } finally {
      setBusy(false);
    }
  };

  const arrow =
    "grid size-9 place-items-center rounded-full outline-none transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div
      className={cn(
        "relative z-10 inline-flex items-center rounded-full bg-muted/70",
        className
      )}
    >
      <button
        type="button"
        aria-label="Upvote"
        aria-pressed={state.vote === 1}
        onClick={() => cast(1)}
        className={cn(
          arrow,
          state.vote === 1
            ? "text-primary"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <ArrowBigUp
          className={cn("size-5", state.vote === 1 && "fill-current")}
          aria-hidden="true"
        />
      </button>
      <span className="min-w-6 text-center text-body font-medium tabular-nums text-foreground">
        {state.score}
      </span>
      <button
        type="button"
        aria-label="Downvote"
        aria-pressed={state.vote === -1}
        onClick={() => cast(-1)}
        className={cn(
          arrow,
          state.vote === -1
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <ArrowBigDown
          className={cn("size-5", state.vote === -1 && "fill-current")}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
