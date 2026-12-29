import { createFileRoute } from "@tanstack/react-router";
import { getOnboardingStatusFn } from "~/actions/onboarding";
import { WelcomePage } from "~/features/onboarding/welcome";
import { redirectTo } from "~/lib/router";
import { metadataHead } from "~/lib/seo";
import { requireSession } from "~/lib/session";

// Only same-site paths, so ?next can't bounce someone to another origin.
const safeNext = (value: unknown) =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/student";

export const Route = createFileRoute("/welcome/")({
  validateSearch: (search: Record<string, unknown>) => ({
    next: safeNext(search.next),
  }),
  beforeLoad: async ({ context, location, search }) => {
    await requireSession(
      context.queryClient,
      `/auth/sign-in?next=${encodeURIComponent(location.href)}`
    );
    // Staff, and students who already finished, go straight on.
    const onboarded = await context.queryClient.fetchQuery({
      queryKey: ["onboarding-status"],
      queryFn: () => getOnboardingStatusFn(),
      staleTime: Number.POSITIVE_INFINITY,
    });
    if (onboarded) throw redirectTo(search.next);
  },
  head: () =>
    metadataHead({
      title: "Welcome",
      description: "Set up your account.",
      robots: { index: false },
    }),
  component: Welcome,
});

function Welcome() {
  const { next } = Route.useSearch();
  return <WelcomePage next={next} />;
}
