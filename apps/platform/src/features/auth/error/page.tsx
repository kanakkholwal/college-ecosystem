import { ShieldAlert } from "lucide-react";
import { useEffect } from "react";
import { ReportProblemButton } from "@/components/common/feedback/report-problem-button";
import { ButtonLink } from "@/components/utils/link";
import { type AuthErrorInfo, getAuthError } from "~/auth/errors";
import { autoOpenFeedback, errorContext } from "~/lib/feedback/store";
import { orgConfig } from "~/project.config";
import { GoogleButton, safeNext, withNext } from "../auth-form-ui";
import { AuthHeader } from "../auth-header";

interface Props {
  searchParams: { error?: string; error_description?: string; next?: string };
}

const RETRY_GOOGLE = "Start again and finish the Google screen in one go.";

/** OAuth-only codes that `getAuthError` either lacks or words for the password flow. */
const OAUTH_ERRORS: Record<string, AuthErrorInfo> = {
  ACCESS_DENIED: {
    title: "Google sign in was cancelled",
    description: "Nothing changed. Try again when you're ready.",
  },
  EMAIL_NOT_VERIFIED: {
    title: "Your Google account email isn't verified",
    description: "Verify it with Google, then try again.",
  },
  ACCOUNT_NOT_LINKED: {
    title: "This email already has an account",
    description:
      "Sign in with your email and password, or reset the password if you don't know it.",
  },
  UNABLE_TO_CREATE_USER: {
    title: "We couldn't create your account",
    description:
      "Try again in a minute. If it keeps failing, contact the admin with the code below.",
  },
  UNABLE_TO_CREATE_SESSION: {
    title: "We couldn't sign you in",
    description: "Your account is fine. Try again in a minute.",
  },
  NO_CODE: {
    title: "Google sign in didn't complete",
    description: RETRY_GOOGLE,
  },
  INVALID_CALLBACK_REQUEST: {
    title: "Google sign in didn't complete",
    description: RETRY_GOOGLE,
  },
  NO_CALLBACK_URL: {
    title: "Google sign in didn't complete",
    description: RETRY_GOOGLE,
  },
};

// Retrying Google can't fix these; the user needs the admin or another route.
const NO_RETRY = new Set([
  "BANNED_USER",
  "RESULT_NOT_FOUND",
  "ACCOUNT_NOT_LINKED",
  "SOCIAL_ACCOUNT_ALREADY_LINKED",
  "ACCOUNT_ALREADY_LINKED_TO_DIFFERENT_USER",
]);

// Failures on our side; user errors (wrong password, cancelled, wrong account) never auto-open feedback.
const SERVER_FAILURES = new Set([
  "UNABLE_TO_CREATE_USER",
  "FAILED_TO_CREATE_USER",
  "UNABLE_TO_CREATE_SESSION",
  "FAILED_TO_CREATE_SESSION",
  "RESULT_LOOKUP_FAILED",
  "FACULTY_LOOKUP_FAILED",
  "EMAIL_SEND_FAILED",
  "INTERNAL_SERVER_ERROR",
]);

const WRONG_ACCOUNT = new Set([
  "ORG_EMAIL_REQUIRED",
  "UNABLE_TO_GET_USER_INFO",
]);

export default function AuthErrorPage({ searchParams }: Props) {
  const code = searchParams.error?.toUpperCase();
  const next = safeNext(searchParams.next);
  // error_description can carry server internals, so only mapped copy is ever shown.
  const { title, description, action } =
    (code && OAUTH_ERRORS[code]) || getAuthError(code ? { code } : null);
  const canRetry = !code || !NO_RETRY.has(code);

  useEffect(() => {
    if (code && SERVER_FAILURES.has(code)) {
      autoOpenFeedback({ ...errorContext(null, code), message: title });
    }
  }, [code, title]);

  return (
    <div className="flex flex-col gap-5">
      <AuthHeader
        icon={<ShieldAlert />}
        tone="destructive"
        title={title}
        description={description}
      />

      {code && WRONG_ACCOUNT.has(code) && (
        <p className="rounded-xl bg-card px-3 py-2.5 text-body text-muted-foreground">
          On the Google screen choose{" "}
          <span className="font-medium text-foreground">
            Use another account
          </span>{" "}
          and sign in with your {orgConfig.mailSuffix} address.
        </p>
      )}

      <div className="flex flex-col gap-2">
        {canRetry ? (
          <GoogleButton next={next} label="Try Google again" />
        ) : (
          action && (
            <ButtonLink href={action.href} variant="default" className="w-full">
              {action.label}
            </ButtonLink>
          )
        )}
        <ButtonLink
          href={withNext("/auth/sign-in", next)}
          variant="secondary"
          className="w-full"
        >
          Use email and password instead
        </ButtonLink>
        <ButtonLink href="/" variant="ghost" size="sm" className="mx-auto">
          Go to home
        </ButtonLink>
      </div>

      {code && (
        <p className="text-caption text-muted-foreground">
          Error code{" "}
          <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-foreground">
            {code}
          </code>
          . Share it if you contact the admin.
        </p>
      )}
      {code && (
        <ReportProblemButton
          code={code}
          error={{ message: title }}
          size="sm"
          className="mx-auto"
        />
      )}
    </div>
  );
}
