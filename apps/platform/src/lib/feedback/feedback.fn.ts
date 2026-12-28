import { createServerFn } from "@tanstack/react-start";
import { getSession } from "~/auth/server";
import { sendEmail } from "~/lib/email";
import { getClientIp } from "~/lib/rate-limit";
import {
  claimKeysFor,
  claimOnce,
  identityKeys,
  issueFeedbackToken,
  releaseClaims,
  verifyFeedbackToken,
  withinGlobalLimit,
  withinIdentityLimits,
} from "./guard";
import {
  type FeedbackInput,
  type FeedbackResult,
  feedbackInputSchema,
  redactUrl,
} from "./shared";

const FAILED: FeedbackResult = { ok: false, reason: "failed" };
const LIMITED: FeedbackResult = { ok: false, reason: "rate_limited" };

/** Fetched when the form opens; the submit must come at least 3 seconds later. */
export const getFeedbackTokenFn = createServerFn({ method: "POST" }).handler(
  async () => ({ token: await issueFeedbackToken() })
);

// Decision (product): every rejection maps to one of two generic replies, so probing can't
// tell which check (honeypot, timing, links, repeat, limiter) tripped.
export const submitFeedbackFn = createServerFn({ method: "POST" })
  .validator((input: FeedbackInput) => input)
  .handler(async ({ data }): Promise<FeedbackResult> => {
    try {
      const parsed = feedbackInputSchema.safeParse(data);
      if (!parsed.success || parsed.data.website) return FAILED;
      const input = parsed.data;

      const nonce = await verifyFeedbackToken(input.token);
      if (!nonce) return FAILED;

      const { feedbackRecipients } = await import("./recipients");
      const recipients = feedbackRecipients();
      if (recipients.length === 0) {
        console.error("[feedback] no feedback recipients configured");
        return FAILED;
      }

      // A signed-in reporter is always their account email; the form field is ignored.
      const session = await getSession();
      const user = session?.user ?? null;
      const email = user?.email ?? (input.email || null);

      const identities = await identityKeys({
        ip: await getClientIp(),
        userId: user?.id,
        email,
      });
      if (!(await withinIdentityLimits(identities))) return LIMITED;

      const claimed = await claimOnce(
        await claimKeysFor(nonce, identities, input.message)
      );
      if (!claimed) return FAILED;

      try {
        if (!(await withinGlobalLimit())) {
          await releaseClaims(claimed);
          return LIMITED;
        }
        await sendEmail({
          template: "feedback",
          to: recipients,
          replyTo: email ?? undefined,
          props: {
            type: input.type,
            message: input.message,
            reporter: {
              email,
              userId: user?.id ?? null,
              username: user?.username ?? null,
              name: user?.name ?? null,
            },
            pageUrl: input.pageUrl && redactUrl(input.pageUrl),
            userAgent: input.userAgent,
            appVersion: input.appVersion,
            context: input.context && {
              ...input.context,
              path: input.context.path && redactUrl(input.context.path),
            },
            submittedAt: new Date().toISOString(),
          },
        });
      } catch (err) {
        await releaseClaims(claimed).catch(() => {});
        throw err;
      }
      return { ok: true };
    } catch (err) {
      console.error("[feedback] submit failed", err);
      return FAILED;
    }
  });
