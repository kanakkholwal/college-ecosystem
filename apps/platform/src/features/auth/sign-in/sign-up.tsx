"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { authClient } from "~/auth/client";
import { type AuthErrorInfo, getAuthError } from "~/auth/errors";
import { passwordSchema } from "~/constants";
import { orgConfig } from "~/project.config";
import {
  AuthAlert,
  AuthDivider,
  EMAIL_PLACEHOLDER,
  GoogleButton,
  NEW_PASSWORD_RULES,
  OrgEmailNote,
  RULES_ROW_CLASS,
  SubmitButton,
  useCooldown,
  useFocusOnShow,
  useNextPath,
} from "../auth-form-ui";
import { AuthHeader } from "../auth-header";

// New accounts verify, then see /welcome once; it forwards anyone who doesn't need it.
const welcomeThen = (next: string) =>
  `/welcome?next=${encodeURIComponent(next)}`;

const SignUpSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Enter your college email")
    .email("Enter a valid email address")
    .refine((val) => val.endsWith(orgConfig.mailSuffix), {
      message: `Use your ${orgConfig.mailSuffix} address`,
    }),
  password: passwordSchema,
});

type SignUpValues = z.infer<typeof SignUpSchema>;

const RESEND_COOLDOWN_S = 60;

export default function SignUpForm() {
  const next = useNextPath();
  const [isLoading, setIsLoading] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [formError, setFormError] = useState<AuthErrorInfo | null>(null);
  const [createdFor, setCreatedFor] = useState<string | null>(null);
  const confirmationRef = useFocusOnShow<HTMLDivElement>(!!createdFor);

  const form = useForm<SignUpValues>({
    resolver: zodResolver(SignUpSchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(data: SignUpValues) {
    if (isLoading) return;
    setFormError(null);
    setIsLoading(true);
    try {
      const res = await authClient.signUp.email({
        email: data.email,
        password: data.password,
        name: data.name,
        callbackURL: welcomeThen(next),
        // The username plugin requires it; user.create.before derives the same value from the email.
        username: data.email.split("@")[0],
      });
      if (res.error) {
        const authError = getAuthError(res.error);
        setFormError(authError);
        if (authError.field) {
          form.setError(authError.field, { message: authError.title });
        }
        return;
      }
      setCreatedFor(data.email);
    } catch {
      setFormError(getAuthError(null));
    } finally {
      setIsLoading(false);
    }
  }

  if (createdFor) {
    return (
      <SignUpSent
        email={createdFor}
        next={next}
        panelRef={confirmationRef}
        onReset={() => {
          setCreatedFor(null);
          form.reset();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        <GoogleButton
          next={next}
          label="Sign up with Google"
          disabled={isLoading}
          onStart={() => {
            setGoogleBusy(true);
            setFormError(null);
          }}
          onError={(error) => {
            setGoogleBusy(false);
            setFormError(error);
          }}
        />
        <OrgEmailNote>
          Google fills your profile in from college records.
        </OrgEmailNote>
      </div>

      <AuthDivider label="or create a password" />

      <AuthAlert error={formError} />

      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoComplete="name"
                      autoCapitalize="words"
                      placeholder="Aarav Sharma"
                    />
                  </FormControl>
                  <FormMessage aria-live="polite" />
                </FormItem>
              )}
            />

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

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl ref={field.ref}>
                    <PasswordInput
                      label="Password"
                      name={field.name}
                      value={field.value}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      rules={NEW_PASSWORD_RULES}
                      className={RULES_ROW_CLASS}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                    />
                  </FormControl>
                  <FormMessage aria-live="polite" />
                </FormItem>
              )}
            />

            <SubmitButton
              variant="secondary"
              pending={isLoading}
              pendingLabel="Creating account..."
              disabled={googleBusy}
            >
              Create account
            </SubmitButton>
          </FieldGroup>
        </form>
      </Form>
    </div>
  );
}

function SignUpSent({
  email,
  next,
  panelRef,
  onReset,
}: {
  email: string;
  next: string;
  panelRef: React.RefObject<HTMLDivElement | null>;
  onReset: () => void;
}) {
  const [cooldown, setCooldown] = useCooldown();
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<AuthErrorInfo | null>(null);
  const [tone, setTone] = useState<"success" | "destructive">("success");

  async function resend() {
    if (sending || cooldown > 0) return;
    setSending(true);
    setNotice(null);
    try {
      const res = await authClient.sendVerificationEmail({
        email,
        callbackURL: welcomeThen(next),
      });
      if (res.error) {
        setTone("destructive");
        setNotice(getAuthError(res.error));
        return;
      }
      setTone("success");
      setNotice({ title: "Sent again. The newest link replaces the old one." });
      setCooldown(RESEND_COOLDOWN_S);
    } catch {
      setTone("destructive");
      setNotice(getAuthError(null));
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      className="flex flex-col gap-5 outline-none"
    >
      <AuthHeader
        icon={<MailCheck />}
        tone="success"
        level={2}
        title="Check your college inbox"
        description={
          <>
            We sent a verification link to{" "}
            <span className="font-medium text-foreground">{email}</span>. Open
            it within an hour to finish; it signs you in straight away.
          </>
        }
      />
      <ul className="flex flex-col gap-1 rounded-2xl bg-card p-1 text-body">
        <li className="rounded-xl bg-background px-3 py-2.5 text-muted-foreground shadow-(--surface-shadow) dark:bg-popover">
          Not there in a minute? Check Spam and Promotions.
        </li>
        <li className="rounded-xl bg-background px-3 py-2.5 text-muted-foreground shadow-(--surface-shadow) dark:bg-popover">
          Already had an account? No email comes for those. Use Continue with
          Google, or Forgot password on the sign in tab.
        </li>
      </ul>

      <AuthAlert error={notice} tone={tone} />

      <div className="flex flex-col gap-2">
        <Button
          variant="secondary"
          className="w-full"
          loading={sending}
          loadingLabel="Sending..."
          disabled={cooldown > 0}
          onClick={resend}
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend the link"}
        </Button>
        <Button variant="ghost" size="sm" className="mx-auto" onClick={onReset}>
          Use a different email
        </Button>
      </div>
    </div>
  );
}
