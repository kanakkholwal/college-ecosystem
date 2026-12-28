"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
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
import { toast } from "@/components/ui/toast";
import { authClient } from "~/auth/client";
import { type AuthErrorInfo, getAuthError } from "~/auth/errors";
import { Link } from "~/lib/router";
import { orgConfig } from "~/project.config";
import {
  AuthAlert,
  AuthDivider,
  EMAIL_PLACEHOLDER,
  GoogleButton,
  OrgEmailNote,
  SubmitButton,
  useNextPath,
} from "../auth-form-ui";

const SignInSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Enter your college email")
    .email("Enter a valid email address")
    .refine((val) => val.endsWith(orgConfig.mailSuffix), {
      message: `Use your ${orgConfig.mailSuffix} address`,
    }),
  password: z.string().min(1, "Enter your password"),
});

type SignInValues = z.infer<typeof SignInSchema>;

const forgotHref = (email: string) =>
  email
    ? `/auth/forgot-password?email=${encodeURIComponent(email.trim())}`
    : "/auth/forgot-password";

/** Sign-in specific copy for the two errors most existing users hit. */
function signInError(
  error: Parameters<typeof getAuthError>[0],
  email: string
): AuthErrorInfo {
  const code = error?.code?.toUpperCase();
  // Better Auth returns this for a wrong password AND for accounts with no password at all,
  // which is every user created by Google sign-in or the results import.
  if (code === "INVALID_EMAIL_OR_PASSWORD" || error?.status === 401) {
    return {
      title: "Email or password didn't match",
      description:
        "No password yet? Accounts made through Google have none. Use Continue with Google, or set a password.",
      action: { label: "Set or reset your password", href: forgotHref(email) },
    };
  }
  if (code === "EMAIL_NOT_VERIFIED") {
    return {
      title: "Verify your email to finish signing in",
      description: `We just sent a new verification link to ${email}. Open it from your inbox (check Spam too) and it signs you in.`,
      action: {
        label: "Didn't get it? Resend the link",
        href: `/auth/verify-mail?email=${encodeURIComponent(email)}`,
      },
    };
  }
  return getAuthError(error);
}

export default function SignInForm() {
  const next = useNextPath();
  // "redirecting" keeps the button locked while the browser follows the callback.
  const [status, setStatus] = useState<"idle" | "pending" | "redirecting">(
    "idle"
  );
  const [googleBusy, setGoogleBusy] = useState(false);
  const [formError, setFormError] = useState<AuthErrorInfo | null>(null);

  const form = useForm<SignInValues>({
    resolver: zodResolver(SignInSchema),
    mode: "onTouched",
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(data: SignInValues) {
    if (status !== "idle") return;
    setFormError(null);
    setStatus("pending");
    try {
      // rememberMe is left at Better Auth's default (true); passing false made every
      // password session end when the browser closed.
      const res = await authClient.signIn.email({
        email: data.email,
        password: data.password,
        callbackURL: next,
      });
      if (res.error) {
        setStatus("idle");
        const authError = signInError(res.error, data.email);
        setFormError(authError);
        if (authError.field === "email") {
          form.setError("email", { message: authError.title });
        }
        return;
      }
      setStatus("redirecting");
      toast.success("Signed in");
    } catch {
      setStatus("idle");
      setFormError(getAuthError(null));
    }
  }

  const pending = status !== "idle";
  const typedEmail = form.watch("email");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        <GoogleButton
          next={next}
          label="Continue with Google"
          disabled={pending}
          onStart={() => {
            setGoogleBusy(true);
            setFormError(null);
          }}
          onError={(error) => {
            setGoogleBusy(false);
            setFormError(error);
          }}
        />
        <OrgEmailNote />
      </div>

      <AuthDivider label="or use a password" />

      <AuthAlert error={formError} />

      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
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
                      autoComplete="username"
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
                  <div className="flex items-center justify-between gap-2">
                    <FormLabel>Password</FormLabel>
                    <Link
                      href={forgotHref(typedEmail)}
                      className="rounded-sm text-caption font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Forgot or never set one?
                    </Link>
                  </div>
                  <FormControl ref={field.ref}>
                    <PasswordInput
                      label="Password"
                      name={field.name}
                      value={field.value}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      autoComplete="current-password"
                      placeholder="Your password"
                    />
                  </FormControl>
                  <FormMessage aria-live="polite" />
                </FormItem>
              )}
            />

            <SubmitButton
              variant="secondary"
              pending={pending}
              pendingLabel={
                status === "redirecting" ? "Signing you in..." : "Checking..."
              }
              disabled={googleBusy}
            >
              Sign in
            </SubmitButton>
          </FieldGroup>
        </form>
      </Form>
    </div>
  );
}
