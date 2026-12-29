import { createServerFn } from "@tanstack/react-start";
import { and, count, eq, gt, inArray } from "drizzle-orm";
import { getCurrentSession } from "~/auth/guards";
import { ROLES_ENUMS } from "~/constants";
import { db } from "~/db/connect";
import { hostels, spacePosts, spaces, users } from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import { studyYear } from "~/lib/notices/rules";
import { hasAlias } from "~/lib/spaces/access";

const isStudent = (roles: string[] | null | undefined) =>
  !!roles?.includes(ROLES_ENUMS.STUDENT);

/** False only for a student who hasn't finished or skipped /welcome. */
export const getOnboardingStatusFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<boolean> => {
    const session = await getCurrentSession();
    if (!session || !isStudent(session.user.other_roles)) return true;
    const [row] = await db
      .select({ at: users.onboardedAt })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);
    return !!row?.at;
  }
);

export type SuggestedSpace = {
  slug: string;
  name: string;
  description: string;
  /** Posts in the last 30 days. */
  recentPosts: number;
  why: string;
};

export type OnboardingData = {
  name: string;
  username: string;
  department: string;
  year: number | null;
  hostel: string | null;
  alias: string | null;
  suggestions: SuggestedSpace[];
};

// Decision (product): suggestions are links, not memberships; Spaces has no join or follow.
// Order matters: the first match per reason wins and the list stops at four.
function pickSpaces(year: number | null, hasHostel: boolean) {
  const picks: { slug: string; why: string }[] = [
    { slug: "general", why: "Where everyone says hi and asks anything" },
    { slug: "academics", why: "Notes, doubts and exam prep from your batch" },
  ];
  if (hasHostel)
    picks.push({ slug: "hostel", why: "Mess, Wi-Fi and life in your hostel" });
  picks.push(
    year !== null && year >= 3
      ? { slug: "placements", why: "Internship and placement experiences" }
      : { slug: "clubs", why: "Find a club and its recruitment posts" }
  );
  if (!hasHostel)
    picks.push({
      slug: "buy-sell",
      why: "Second-hand books, cycles and coolers",
    });
  return picks.slice(0, 4);
}

export const getOnboardingFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<OnboardingData> => {
    const session = await getCurrentSession();
    if (!session) throw new UserFacingError("Sign in first");
    const user = session.user;
    const year = studyYear(user.username);
    const picks = pickSpaces(year, !!user.hostelId);
    const [me, hostel, rows] = await Promise.all([
      db
        .select({ alias: users.displayUsername })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1),
      user.hostelId
        ? db
            .select({ name: hostels.name })
            .from(hostels)
            .where(eq(hostels.id, user.hostelId))
            .limit(1)
        : Promise.resolve([]),
      db
        .select({
          slug: spaces.slug,
          name: spaces.name,
          description: spaces.description,
          recentPosts: count(spacePosts.id),
        })
        .from(spaces)
        .leftJoin(
          spacePosts,
          and(
            eq(spacePosts.spaceId, spaces.id),
            eq(spacePosts.hidden, false),
            gt(spacePosts.createdAt, new Date(Date.now() - 30 * 86_400_000))
          )
        )
        .where(
          and(
            eq(spaces.archived, false),
            inArray(
              spaces.slug,
              picks.map((p) => p.slug)
            )
          )
        )
        .groupBy(spaces.id),
    ]);
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    const alias = me[0]?.alias;
    return {
      name: user.name,
      username: user.username,
      department: user.department,
      year,
      hostel: hostel[0]?.name ?? null,
      alias: hasAlias(alias) ? alias : null,
      suggestions: picks.flatMap((p) => {
        const space = bySlug.get(p.slug);
        return space ? [{ ...space, why: p.why }] : [];
      }),
    };
  }
);

export const finishOnboardingFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<ActionResult<true>> =>
    runAction("Couldn't save that", async () => {
      const session = await getCurrentSession();
      if (!session) throw new UserFacingError("Sign in first");
      await db
        .update(users)
        .set({ onboardedAt: new Date() })
        .where(eq(users.id, session.user.id));
      return true as const;
    })
);
