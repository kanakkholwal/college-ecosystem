"use client";

import { useState } from "react";
import { PollVote } from "@/components/animated/poll-vote";
import { toast } from "@/components/ui/toast";
import { type SpacePoll, votePollFn } from "~/actions/spaces";

/** Live poll through baby-ui Poll Vote; a closed poll shows its final shares without controls. */
export function SpacePollView({
  postId,
  poll,
}: {
  postId: string;
  poll: SpacePoll;
}) {
  const mine = poll.mine[0];
  const [value, setValue] = useState<string | null>(
    mine === undefined ? null : String(mine)
  );

  if (poll.closed) {
    return (
      <div className="flex flex-col gap-2">
        {poll.options.map((label, i) => {
          const share = poll.total
            ? Math.round((poll.counts[i] / poll.total) * 100)
            : 0;
          return (
            <div
              key={label}
              className="relative overflow-hidden rounded-xl bg-muted/60 px-3 py-2.5"
            >
              <div
                className="absolute inset-y-0 left-0 bg-foreground/8"
                style={{ width: `${share}%` }}
              />
              <div className="relative flex items-center justify-between gap-3 text-body">
                <span className="text-foreground">{label}</span>
                <span className="tabular-nums text-muted-foreground">
                  {share}%
                </span>
              </div>
            </div>
          );
        })}
        <p className="text-caption text-muted-foreground">
          Closed · {poll.total} {poll.total === 1 ? "vote" : "votes"}
        </p>
      </div>
    );
  }

  // Poll Vote adds the viewer's pick on top of the counts it is given, so theirs is taken out first.
  const options = poll.options.map((label, i) => ({
    id: String(i),
    label,
    votes: poll.counts[i] - (mine === i ? 1 : 0),
  }));
  const shown =
    options.reduce((sum, o) => sum + o.votes, 0) + (value === null ? 0 : 1);
  return (
    <PollVote
      className="max-w-none"
      labels={{ votes: shown === 1 ? "{count} vote" : "{count} votes" }}
      options={options}
      value={value}
      onValueChange={async (next) => {
        if (next === null) return;
        const before = value;
        setValue(next);
        try {
          const result = await votePollFn({
            data: { postId, options: [Number(next)] },
          });
          if (!result.ok) {
            setValue(before);
            toast.error(result.error);
          }
        } catch {
          setValue(before);
          toast.error("Couldn't save your vote");
        }
      }}
    />
  );
}
