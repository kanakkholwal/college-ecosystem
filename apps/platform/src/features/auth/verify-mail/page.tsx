"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  Loader2,
  MailQuestion,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ButtonLink } from "@/components/utils/link";
import { authClient } from "~/auth/client";
import { type AuthErrorInfo, getAuthError } from "~/auth/errors";
import { useSearchParams } from "~/lib/router";
import { orgConfig } from "~/project.config";
import {
  AuthAlert,
  EMAIL_PLACEHOLDER,
  SubmitButton,
  safeNext,
  useCooldown,
} from "../auth-form-ui";
import { AuthHeader } from "../auth-header";

type Status = "verifying" | "success" | "error";

const RESEND_COOLDOWN_S = 60;

const ResendSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Enter your college email")
    .email("Enter a valid email address")
    .refine((val) => val.endsWith(orgConfig.mailSuffix), {
      message: `Use your ${orgConfig.mailSuffix} address`,
    }),
});

type ResendValues = z.infer<typeof ResendSchema>;

const EXPIRED_COPY: Record<string, string> = {
  TOKEN_EXPIRED: "This link has expired. Links work for an hour.",
  INVALID_TOKEN: "This link is invalid or was already used.",
  USER_NOT_FOUND: "We couldn't find the account this link was for.",
};

export default function VerifyEmail() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const next = safeNext(searchParams.get("next"));
  const email = searchParams.get("email") ?? "";

  const [status, setStatus] = useState<Status>("verifying");
  const [error, setError] = useState<{ code?: string; info: AuthErrorInfo }>();
  // Tokens are single use: a second call (Strict Mode, remount) would fail and mask the success.
  const verifiedToken = useRef<string | null>(null);

  useEffect(() => {
    if (!token || verifiedToken.current === token) return;
    verifiedToken.current = token;

    const verify = async () => {
      setStatus("verifying");
      try {
        const res = await authClient.verifyEmail({ query: { token } });
        if (res.error) {
          setStatus("error");
          setError({
            code: res.error.code?.toUpperCase(),
            info: getAuthError(res.error),
          });
        } else {
          setStatus("success");
        }
      } catch {
        setStatus("error");
        setError({ info: getAuthError(null) });
      }
    };

    verify();
  }, [token]);

  if (!token) {
    return (
      <div className="flex flex-col gap-5">
        <AuthHeader
          icon={<MailQuestion />}
          title="Get a new verification link"
          description={`We'll send it to your ${orgConfig.mailSuffix} inbox.`}
        />
        <ResendForm defaultEmail={email} next={next} />
        <BackToSignIn />
      </div>
    );
  }

  if (status === "verifying") {
    return (
      <div className="flex flex-col gap-5" aria-busy="true">
        <AuthHeader
          icon={<Loader2 className="animate-spin motion-reduce:animate-none" />}
          title="Verifying your email"
          description="This takes a moment. Keep this tab open."
        />
        <p className="sr-only" role="status">
          Verifying your email
        </p>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="flex flex-col gap-5" role="status">
        <AuthHeader
          icon={<ShieldCheck />}
          tone="success"
          title="Email verified"
          description="You're signed in and your account is ready."
        />
        {/* A plain link, so the next page loads with the session cookie verifyEmail just set. */}
        <Button href={next} className="w-full">
          Continue
        </Button>
      </div>
    );
  }

  const description =
    (error?.code && EXPIRED_COPY[error.code]) ?? error?.info.title;

  return (
    <div className="flex flex-col gap-5">
      <AuthHeader
        icon={<ShieldAlert />}
        tone="destructive"
        title="We couldn't verify your email"
        description={description}
      />
      <AuthAlert
        tone="info"
        error={{
          title: "Get a fresh link",
          description:
            "Enter your college email and we'll send a new one. Already verified? Just sign in.",
        }}
      />
      <ResendForm defaultEmail={email} next={next} />
      <BackToSignIn />
    </div>
  );
}

function ResendForm({
  defaultEmail,
  next,
}: {
  defaultEmail: string;
  next: string;
}) {
  const [pending, setPending] = useState(false);
  const [cooldown, setCooldown] = useCooldown();
  const [notice, setNotice] = useState<AuthErrorInfo | null>(null);
  const [failed, setFailed] = useState(false);

  const form = useForm<ResendValues>({
    resolver: zodResolver(ResendSchema),
    mode: "onTouched",
    defaultValues: { email: defaultEmail },
  });

  async function onSubmit({ email }: ResendValues) {
    if (pending || cooldown > 0) return;
    setPending(true);
    setNotice(null);
    try {
      const res = await authClient.sendVerificationEmail({
        email,
        callbackURL: next,
      });
      if (res.error) {
        setFailed(true);
        setNotice(getAuthError(res.error));
        return;
      }
      setFailed(false);
      // The endpoint answers the same for unknown or verified emails, so the copy can't promise more.
      setNotice({
        title: "Check your inbox",
        description: `If ${email} still needs verifying, a new link is on its way. Check Spam too.`,
      });
      setCooldown(RESEND_COOLDOWN_S);
    } catch {
      setFailed(true);
      setNotice(getAuthError(null));
    } finally {
      setPending(false);
    }
  }

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <AuthAlert error={notice} tone={failed ? "destructive" : "success"} />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>College email</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={EMAIL_PLACEHOLDER}
                />
              </FormControl>
              <FormMessage aria-live="polite" />
            </FormItem>
          )}
        />
        <SubmitButton
          pending={pending}
          pendingLabel="Sending..."
          disabled={cooldown > 0}
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Send verification link"}
        </SubmitButton>
      </form>
    </Form>
  );
}

function BackToSignIn() {
  return (
    <ButtonLink
      href="/auth/sign-in"
      variant="ghost"
      size="sm"
      className="mx-auto"
    >
      <ArrowLeft />
      Back to sign in
    </ButtonLink>
  );
}
