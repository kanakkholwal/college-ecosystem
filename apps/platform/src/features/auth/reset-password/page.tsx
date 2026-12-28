"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound, LinkIcon, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { PasswordInput } from "@/components/ui/password-input";
import { ButtonLink } from "@/components/utils/link";
import { authClient } from "~/auth/client";
import { type AuthErrorInfo, getAuthError } from "~/auth/errors";
import { passwordSchema } from "~/constants";
import { useSearchParams } from "~/lib/router";
import {
  AuthAlert,
  NEW_PASSWORD_RULES,
  RULES_ROW_CLASS,
  SubmitButton,
  useFocusOnShow,
} from "../auth-form-ui";
import { AuthHeader } from "../auth-header";

const ResetSchema = z
  .object({
    newPassword: passwordSchema,
    confirmNewPassword: z.string().min(1, "Repeat the new password"),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "Passwords do not match",
    path: ["confirmNewPassword"],
  });

type ResetValues = z.infer<typeof ResetSchema>;

const LINK_ERRORS = new Set(["INVALID_TOKEN", "TOKEN_EXPIRED"]);

export default function ResetPassword() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"idle" | "pending" | "done">("idle");
  const [linkInvalid, setLinkInvalid] = useState(
    !token || LINK_ERRORS.has(searchParams.get("error") ?? "")
  );
  const [formError, setFormError] = useState<AuthErrorInfo | null>(null);
  const doneRef = useFocusOnShow<HTMLDivElement>(status === "done");

  const form = useForm<ResetValues>({
    resolver: zodResolver(ResetSchema),
    mode: "onTouched",
    defaultValues: { newPassword: "", confirmNewPassword: "" },
  });

  async function onSubmit(data: ResetValues) {
    if (status !== "idle") return;
    if (!token) {
      setLinkInvalid(true);
      return;
    }

    setStatus("pending");
    setFormError(null);
    try {
      const res = await authClient.resetPassword({
        newPassword: data.newPassword,
        token,
      });

      if (res.error) {
        setStatus("idle");
        if (LINK_ERRORS.has(res.error.code ?? "")) {
          setLinkInvalid(true);
          return;
        }
        const authError = getAuthError(res.error);
        if (authError.field === "password") {
          form.setError("newPassword", { message: authError.title });
          form.setFocus("newPassword");
        } else {
          setFormError(authError);
        }
        return;
      }
      setStatus("done");
    } catch {
      setStatus("idle");
      setFormError(getAuthError(null));
    }
  }

  if (status === "done") {
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        className="flex flex-col gap-5 outline-none"
      >
        <AuthHeader
          icon={<ShieldCheck />}
          tone="success"
          title="Password saved"
          description="Sign in with your college email and the new password."
        />
        <ButtonLink href="/auth/sign-in" variant="default" className="w-full">
          Go to sign in
        </ButtonLink>
      </div>
    );
  }

  if (linkInvalid) {
    return (
      <div className="flex flex-col gap-5">
        <AuthHeader
          icon={<LinkIcon />}
          tone="destructive"
          title="This reset link has expired"
          description="Links work once, for an hour. Request a fresh one."
        />
        <ButtonLink
          href="/auth/forgot-password"
          variant="default"
          className="w-full"
        >
          Request a new link
        </ButtonLink>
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

  return (
    <div className="flex flex-col gap-5">
      <AuthHeader
        icon={<KeyRound />}
        title="Choose a new password"
        description="Use it with your college email next time you sign in."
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
            name="newPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl ref={field.ref}>
                  <PasswordInput
                    label="New password"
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

          <FormField
            control={form.control}
            name="confirmNewPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm new password</FormLabel>
                <FormControl ref={field.ref}>
                  <PasswordInput
                    label="Confirm new password"
                    name={field.name}
                    value={field.value}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    autoComplete="new-password"
                    placeholder="Type it again"
                  />
                </FormControl>
                <FormMessage aria-live="polite" />
              </FormItem>
            )}
          />

          <SubmitButton pending={status === "pending"} pendingLabel="Saving...">
            Save password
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
