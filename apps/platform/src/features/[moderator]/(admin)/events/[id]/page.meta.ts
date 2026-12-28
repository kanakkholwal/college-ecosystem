import type { Metadata } from "~/lib/seo";
import { cache } from "react";
import { getEventById } from "~/actions/common.events";

export const loadEvent = cache(getEventById);

export type Props = { params: { id: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await loadEvent(params.id);
  return { title: event ? `${event.title} | Events` : "Event not found" };
}
