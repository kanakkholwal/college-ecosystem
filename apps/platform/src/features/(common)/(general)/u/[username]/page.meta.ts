import type { Metadata } from "~/lib/seo";
import { orgConfig } from "~/project.config";
import { getProfile, type Profile, parseHandle } from "./data";

export type Props = {
  params: { username: string };
  searchParams: { tab?: string; page?: string };
};

export async function generateMetadata({
  params,
}: Pick<Props, "params">): Promise<Metadata> {
  const handle = parseHandle(params.username);
  const profile = handle ? await getProfile(handle) : null;
  if (!profile) return { title: "Profile not found", robots: { index: false } };
  return {
    title: `${profile.name} (@${profile.username})`,
    description: `${profile.name} on the ${orgConfig.shortName} platform: community posts, polls and announcements.`,
    alternates: { canonical: `/u/${profile.username}` },
    // Profiles name a real student; keep them out of search results.
    robots: { index: false, follow: false },
  };
}
