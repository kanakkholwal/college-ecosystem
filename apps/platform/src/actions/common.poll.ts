import { createServerFn } from "@tanstack/react-start";
import { and, asc, desc, eq, gt, lte } from "drizzle-orm";
import { invalidateRouter } from "~/lib/router-ref";

import { ROLES_ENUMS } from "~/constants";
import {
  type PollInput,
  pollInputSchema,
} from "@/components/application/poll/schema";
import { getSession } from "~/auth/server";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { pollVotes, polls } from "~/db/schema";
import { isUniqueViolation } from "~/lib/pg-errors";
import { type PollType, readablePoll, toPollsWithVotes } from "./content.rows";

export type { PollType } from "./content.rows";

export type PollActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const fail = (error: string) => ({ ok: false, error }) as const;

const createPollServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [PollInput])
  .handler(
    async ({ data: [input] }): Promise<PollActionResult<{ id: string }>> => {
      const session = await getSession();
      if (!session) return fail("Sign in to create a poll.");

      const parsed = pollInputSchema.safeParse(input);
      if (!parsed.success) {
        return fail(
          parsed.error.issues[0]?.message ?? "Check the poll details."
        );
      }

      try {
        const [poll] = await db
          .insert(polls)
          .values({ ...parsed.data, createdBy: session.user.username })
          .returning({ id: polls.id });
        return { ok: true, data: { id: poll.id } };
      } catch (err) {
        console.error(err);
        return fail("Couldn't create the poll. Try again.");
      }
    }
  );

export const createPoll = async (input: PollInput) => {
  const result = await createPollServerFn({ data: [input] });
  await invalidateRouter();
  return result;
};

const getOpenPollsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<PollType[]> => {
    const rows = await db
      .select()
      .from(polls)
      .where(gt(polls.closesAt, new Date()))
      .orderBy(asc(polls.closesAt));
    return toPollsWithVotes(rows);
  }
);

export const getOpenPolls = async () => {
  const result = await getOpenPollsServerFn();
  return result;
};

const getClosedPollsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<PollType[]> => {
    const rows = await db
      .select()
      .from(polls)
      .where(and(lte(polls.closesAt, new Date()), readablePoll))
      .orderBy(desc(polls.closesAt));
    return toPollsWithVotes(rows);
  }
);

export const getClosedPolls = async () => {
  const result = await getClosedPollsServerFn();
  return result;
};

const getPollByIdServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [id] }): Promise<PollType | null> => {
    if (!isEntityId(id)) return null;
    const [poll] = await db
      .select()
      .from(polls)
      .where(and(eq(polls.id, id), readablePoll))
      .limit(1);
    if (!poll) return null;
    const [withVotes] = await toPollsWithVotes([poll]);
    return withVotes;
  });

export const getPollById = async (id: string) => {
  const result = await getPollByIdServerFn({ data: [id] });
  return result;
};

/** One ballot per user: the poll row lock serialises ballots, so the checks and inserts are atomic. */
const castVoteServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, string[]]) => args)
  .handler(async ({ data: [pollId, selected] }): Promise<PollActionResult> => {
    const session = await getSession();
    if (!session) return fail("Sign in to vote.");
    if (!isEntityId(pollId)) {
      return fail("This poll doesn't exist.");
    }

    const choices = Array.isArray(selected)
      ? [...new Set(selected.filter((c) => typeof c === "string"))]
      : [];
    if (choices.length === 0) return fail("Pick an option first.");

    const userId = session.user.id;
    const now = new Date();

    try {
      const outcome = await db.transaction(async (tx) => {
        const [poll] = await tx
          .select({
            closesAt: polls.closesAt,
            options: polls.options,
            multipleChoice: polls.multipleChoice,
          })
          .from(polls)
          .where(eq(polls.id, pollId))
          .for("update");
        if (!poll) return fail("This poll doesn't exist.");
        if (poll.closesAt <= now) return fail("This poll has closed.");
        const [prior] = await tx
          .select({ id: pollVotes.id })
          .from(pollVotes)
          .where(
            and(eq(pollVotes.pollId, pollId), eq(pollVotes.userId, userId))
          )
          .limit(1);
        if (prior) return fail("You've already voted on this poll.");
        if (
          !choices.every((c) => poll.options.includes(c)) ||
          (choices.length > 1 && !poll.multipleChoice)
        ) {
          return fail("That choice isn't part of this poll.");
        }
        await tx.insert(pollVotes).values(
          choices.map((option) => ({
            pollId,
            userId,
            option,
            createdAt: now,
          }))
        );
        return { ok: true, data: null } as const;
      });
      return outcome;
    } catch (err) {
      if (isUniqueViolation(err)) {
        return fail("You've already voted on this poll.");
      }
      console.error(err);
      return fail("Couldn't record your vote. Try again.");
    }
  });

export const castVote = async (pollId: string, selected: string[]) => {
  const result = await castVoteServerFn({ data: [pollId, selected] });
  await invalidateRouter();
  return result;
};

const deletePollServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [pollId] }): Promise<PollActionResult> => {
    const session = await getSession();
    if (!session) return fail("Sign in to delete a poll.");
    if (!isEntityId(pollId)) {
      return fail("This poll doesn't exist.");
    }

    try {
      const [poll] = await db
        .select({ createdBy: polls.createdBy })
        .from(polls)
        .where(and(eq(polls.id, pollId), readablePoll))
        .limit(1);
      if (!poll) return fail("This poll doesn't exist.");
      if (
        poll.createdBy !== session.user.username &&
        session.user.role !== ROLES_ENUMS.ADMIN
      ) {
        return fail("Only the author or an admin can delete this poll.");
      }
      // Votes go with it through ON DELETE CASCADE.
      await db.delete(polls).where(eq(polls.id, pollId));
      return { ok: true, data: null };
    } catch (err) {
      console.error(err);
      return fail("Couldn't delete the poll. Try again.");
    }
  });

export const deletePoll = async (pollId: string) => {
  const result = await deletePollServerFn({ data: [pollId] });
  await invalidateRouter();
  return result;
};

const getPollsCreatedByLoggedInUserServerFn = createServerFn({
  method: "POST",
}).handler(async (): Promise<PollType[]> => {
  const session = await getSession();
  if (!session) return [];
  const rows = await db
    .select()
    .from(polls)
    .where(and(eq(polls.createdBy, session.user.username), readablePoll))
    .orderBy(desc(polls.createdAt));
  return toPollsWithVotes(rows);
});

export const getPollsCreatedByLoggedInUser = async () => {
  const result = await getPollsCreatedByLoggedInUserServerFn();
  return result;
};
