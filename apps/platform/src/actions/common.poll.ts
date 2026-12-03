import { createServerFn } from "@tanstack/react-start";
import { invalidateRouter } from "~/lib/router-ref";

import { ROLES_ENUMS } from "~/constants";
import {
  type PollInput,
  pollInputSchema,
} from "@/components/application/poll/schema";
import { getSession } from "~/auth/server";
import { isObjectIdString } from "~/constants/hostel_n_outpass";
import dbConnect from "~/lib/dbConnect";
import Poll, { type PollType } from "~/models/poll";
import { serialize } from "~/utils/serialize";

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
        await dbConnect();
        const poll = await Poll.create({
          ...parsed.data,
          votes: [],
          createdBy: session.user.username,
        });
        return { ok: true, data: { id: String(poll._id) } };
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
    await dbConnect();
    const polls = await Poll.find({ closesAt: { $gt: new Date() } })
      .sort({ closesAt: 1 })
      .lean();
    return serialize(polls);
  }
);

export const getOpenPolls = async () => {
  const result = await getOpenPollsServerFn();
  return result;
};

const getClosedPollsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<PollType[]> => {
    await dbConnect();
    const polls = await Poll.find({ closesAt: { $lte: new Date() } })
      .sort({ closesAt: -1 })
      .lean();
    return serialize(polls);
  }
);

export const getClosedPolls = async () => {
  const result = await getClosedPollsServerFn();
  return result;
};

const getPollByIdServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [id] }): Promise<PollType | null> => {
    if (!isObjectIdString(id)) return null;
    await dbConnect();
    const poll = await Poll.findById(id).lean();
    return poll ? serialize(poll) : null;
  });

export const getPollById = async (id: string) => {
  const result = await getPollByIdServerFn({ data: [id] });
  return result;
};

/** One ballot per user: the filter and the push run as a single atomic update. */
const castVoteServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, string[]]) => args)
  .handler(async ({ data: [pollId, selected] }): Promise<PollActionResult> => {
    const session = await getSession();
    if (!session) return fail("Sign in to vote.");
    if (!isObjectIdString(pollId)) {
      return fail("This poll doesn't exist.");
    }

    const choices = Array.isArray(selected)
      ? [...new Set(selected.filter((c) => typeof c === "string"))]
      : [];
    if (choices.length === 0) return fail("Pick an option first.");

    const userId = session.user.id;
    const now = new Date();

    try {
      await dbConnect();
      const updated = await Poll.findOneAndUpdate(
        {
          _id: pollId,
          closesAt: { $gt: now },
          "votes.userId": { $ne: userId },
          options: { $all: choices },
          ...(choices.length > 1 ? { multipleChoice: true } : {}),
        },
        {
          $push: {
            votes: {
              $each: choices.map((option) => ({
                option,
                userId,
                createdAt: now,
              })),
            },
          },
        },
        { returnDocument: "after", timestamps: false, projection: { _id: 1 } }
      ).lean();

      if (!updated) {
        const poll = await Poll.findById(pollId)
          .select("closesAt votes.userId")
          .lean<Pick<PollType, "closesAt" | "votes">>();
        if (!poll) return fail("This poll doesn't exist.");
        if (new Date(poll.closesAt) <= now)
          return fail("This poll has closed.");
        if (poll.votes.some((v) => v.userId === userId)) {
          return fail("You've already voted on this poll.");
        }
        return fail("That choice isn't part of this poll.");
      }

      return { ok: true, data: null };
    } catch (err) {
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
    if (!isObjectIdString(pollId)) {
      return fail("This poll doesn't exist.");
    }

    try {
      await dbConnect();
      const poll = await Poll.findById(pollId)
        .select("createdBy")
        .lean<Pick<PollType, "createdBy">>();
      if (!poll) return fail("This poll doesn't exist.");
      if (
        poll.createdBy !== session.user.username &&
        session.user.role !== ROLES_ENUMS.ADMIN
      ) {
        return fail("Only the author or an admin can delete this poll.");
      }
      await Poll.deleteOne({ _id: pollId });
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
  await dbConnect();
  const polls = await Poll.find({ createdBy: session.user.username })
    .sort({ createdAt: -1 })
    .lean();
  return serialize(polls);
});

export const getPollsCreatedByLoggedInUser = async () => {
  const result = await getPollsCreatedByLoggedInUserServerFn();
  return result;
};
