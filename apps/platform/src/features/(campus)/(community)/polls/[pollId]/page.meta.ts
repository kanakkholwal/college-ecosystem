import type { Metadata } from "~/lib/seo";
import { cache } from "react";
import { getPollById } from "~/actions/common.poll";

export interface Props {
  params: { pollId: string };
}

export const loadPoll = cache((id: string) => getPollById(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { pollId } = params;
  const poll = await loadPoll(pollId);
  if (!poll) return { title: "Poll not found" };

  const description =
    poll.description?.trim().slice(0, 160) ||
    `Vote on "${poll.question}" and see where campus stands.`;
  return {
    title: poll.question,
    description,
    alternates: { canonical: `/polls/${pollId}` },
    openGraph: {
      type: "website",
      title: poll.question,
      description,
    },
  };
}
