"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound, MailCheck } from "lucide-react";
import { useState } from "react";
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
  useCooldown,
  useFocusOnShow,
} from "../auth-form-ui";
import { AuthHeader } from "../auth-header";

const FormSchema = z.object({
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

type ForgotValues = z.infer<typeof FormSchema>;

const RESEND_COOLDOWN_S = 60;

export default function ForgotPassword() {
  const searchParams = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<AuthErrorInfo | null>(null);
  const [cooldown, setCooldown] = useCooldown();
  const [resent, setResent] = useState(false);
  const successRef = useFocusOnShow<HTMLDivElement>(!!sentTo);

  const form = useForm<ForgotValues>({
    resolver: zodResolver(FormSchema),
    mode: "onTouched",
    // Prefilled from the sign-in form so a failed password attempt is one click from a reset.
    defaultValues: { email: searchParams.get("email") ?? "" },
  });

  async function requestLink(email: string) {
    if (isSubmitting) return false;
    setIsSubmitting(true);
    setFormError(null);
    try {
      // The email link is built in ~/auth from the token; redirectTo only has to pass the origin check.
      const res = await authClient.requestPasswordReset({
        email,
        redirectTo: "/auth/reset-password",
      });
      if (res.error) {
        setFormError(getAuthError(res.error));
        return false;
      }
      setCooldown(RESEND_COOLDOWN_S);
      return true;
    } catch {
      setFormError(getAuthError(null));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function onSubmit(data: ForgotValues) {
    if (await requestLink(data.email)) {
      setResent(false);
      setSentTo(data.email);
    }
  }

  if (sentTo) {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        className="flex flex-col gap-5 outline-none"
      >
        <AuthHeader
          icon={<MailCheck />}
          tone="success"
          title="Check your inbox"
          description={
            <>
              If an account exists for{" "}
              <span className="font-medium text-foreground">{sentTo}</span>, a
              reset link is on its way. It works for an hour.
            </>
          }
        />
        <ol className="flex flex-col gap-1 rounded-2xl bg-card p-1 text-body text-muted-foreground">
          {[
            "Open the email from us in your college inbox.",
            "Follow the link and choose a password.",
            "Sign in with your email and that password.",
          ].map((step, i) => (
            <li
              key={step}
              className="flex items-center gap-3 rounded-xl bg-background px-3 py-2.5 shadow-(--surface-shadow) dark:bg-popover"
            >
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-caption font-medium text-foreground">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>

        <AuthAlert error={formError} />
        <AuthAlert
          tone="success"
          error={resent ? { title: "Sent again. Use the newest email." } : null}
        />

        <div className="flex flex-col gap-2">
          <ButtonLink href="/auth/sign-in" variant="default" className="w-full">
            Back to sign in
          </ButtonLink>
          <Button
            variant="secondary"
            className="w-full"
            loading={isSubmitting}
            loadingLabel="Sending..."
            disabled={cooldown > 0}
            onClick={async () => {
              if (await requestLink(sentTo)) setResent(true);
            }}
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend the link"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="mx-auto"
            onClick={() => {
              setSentTo(null);
              setFormError(null);
            }}
          >
            Use a different email
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <AuthHeader
        icon={<KeyRound />}
        title="Set or reset your password"
        description="We'll email you a link to choose a new password."
      />

      <AuthAlert
        tone="info"
        error={{
          title: "Never had a password here?",
          description:
            "Accounts created by Google sign in have none. Request a link to add one, or just use Continue with Google.",
        }}
      />

      <AuthAlert error={formError} />

      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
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

          <SubmitButton pending={isSubmitting} pendingLabel="Sending link...">
            Send reset link
          </SubmitButton>
        </form>
      </Form>

      <ButtonLink
        href="/auth/sign-in"
        variant="ghost"
        size="sm"
        className="mx-auto"
      >
        <ArrowLeft />
        Back to sign in
      </ButtonLink>
    </div>
  );
}
