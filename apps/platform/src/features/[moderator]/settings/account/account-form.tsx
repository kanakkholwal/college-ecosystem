"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PasswordInput, passwordRules } from "@/components/ui/password-input";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ButtonLink } from "@/components/utils/link";
import { changeUserPassword, updateUser } from "~/actions/dashboard.admin";
import { emailSchema, passwordSchema, ROLES_ENUMS } from "~/constants";
import { useRouter } from "~/lib/router";

type AccountUser = {
  id: string;
  email: string;
  role: string;
  gender: string;
  other_emails: string[];
};

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "not_specified", label: "Not specified" },
] as const;

const profileSchema = z.object({
  gender: z.enum(["male", "female", "not_specified"]),
  other_emails: z.array(z.union([emailSchema, z.string().email()])),
});

const passwordFormSchema = z.object({ password: passwordSchema });

// Length, mixed case and a number: the same checks passwordSchema enforces.
const PASSWORD_RULES = passwordRules(8).filter((rule) => rule.id !== "symbol");

function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

export function AccountForm({
  currentUser,
  aliasSection,
}: {
  currentUser: AccountUser;
  aliasSection?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-8">
      <ProfileSection currentUser={currentUser} />
      {aliasSection && (
        <>
          <FieldSeparator />
          {aliasSection}
        </>
      )}
      <FieldSeparator />
      <SecuritySection currentUser={currentUser} />
    </div>
  );
}

function ProfileSection({ currentUser }: { currentUser: AccountUser }) {
  const router = useRouter();
  const [genderLocked, setGenderLocked] = useState(
    currentUser.gender !== "not_specified"
  );

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      gender: currentUser.gender as z.infer<typeof profileSchema>["gender"],
      other_emails: currentUser.other_emails,
    },
  });
  const { isDirty, isSubmitting } = form.formState;
  useUnsavedWarning(isDirty);

  const onSubmit = async (data: z.infer<typeof profileSchema>) => {
    const result = await updateUser(currentUser.id, data);
    if (!result) {
      toast.error("Your profile wasn't saved. Try again.");
      return;
    }
    form.reset({
      gender: result.gender,
      other_emails: result.other_emails ?? [],
    });
    setGenderLocked(result.gender !== "not_specified");
    toast.success("Profile saved");
    router.refresh();
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-6"
      >
        <FieldSet>
          <FieldLegend>Profile</FieldLegend>
          <FieldDescription>
            Signed in as{" "}
            <span className="text-foreground">{currentUser.email}</span>
          </FieldDescription>
          <FieldGroup className="gap-5">
            <FormField
              control={form.control}
              name="gender"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Gender</FormLabel>
                  {genderLocked ? (
                    <p className="flex h-10 items-center gap-2 rounded-lg bg-muted/60 px-3 text-body text-foreground">
                      <Lock
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      {GENDERS.find((g) => g.value === field.value)?.label ??
                        field.value}
                    </p>
                  ) : (
                    <FormControl>
                      <ToggleGroup
                        type="single"
                        variant="segmented"
                        label="Gender"
                        value={field.value}
                        onValueChange={(value) =>
                          value && field.onChange(value)
                        }
                        className="w-full *:flex-1 @md:w-auto"
                      >
                        {GENDERS.map((option) => (
                          <ToggleGroupItem
                            key={option.value}
                            value={option.value}
                          >
                            {option.label}
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    </FormControl>
                  )}
                  <FormDescription>
                    {genderLocked
                      ? "Only an admin can change this. Ask one if it's wrong."
                      : "Used for hostel features. Once saved, only an admin can change it."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="other_emails"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Other emails</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="email"
                      autoComplete="off"
                      placeholder="you@gmail.com, 23bec001@nith.ac.in"
                      defaultValue={field.value.join(", ")}
                      onBlur={field.onBlur}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value
                            .split(",")
                            .map((email) => email.trim())
                            .filter(Boolean)
                        )
                      }
                    />
                  </FormControl>
                  <FormDescription>
                    Other addresses linked to your account. Separate them with
                    commas.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </FieldGroup>
        </FieldSet>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <p
            className="mr-auto text-body text-muted-foreground"
            aria-live="polite"
          >
            {isDirty ? "You have unsaved changes." : "All changes saved."}
          </p>
          <Button
            type="submit"
            variant="default"
            disabled={!isDirty || isSubmitting}
          >
            {isSubmitting ? "Saving..." : "Save profile"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

function SecuritySection({ currentUser }: { currentUser: AccountUser }) {
  // changeUserPassword only accepts admins changing their own password.
  const canChangeHere = currentUser.role === ROLES_ENUMS.ADMIN;

  const form = useForm<z.infer<typeof passwordFormSchema>>({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: { password: "" },
  });
  const { isDirty, isSubmitting } = form.formState;

  const onSubmit = async (data: z.infer<typeof passwordFormSchema>) => {
    const res = await changeUserPassword(currentUser.id, data.password);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    form.reset();
    toast.success("Password changed");
  };

  const legend = (
    <>
      <FieldLegend>Password</FieldLegend>
      <FieldDescription>
        Other devices stay signed in after a change.
      </FieldDescription>
    </>
  );

  if (!canChangeHere) {
    return (
      <FieldSet>
        {legend}
        <Field orientation="horizontal" className="flex-wrap">
          <FieldContent>
            <FieldTitle>Change password</FieldTitle>
            <FieldDescription>
              We email you a link to set a new one.
            </FieldDescription>
          </FieldContent>
          <ButtonLink href="/auth/forgot-password" variant="outline">
            <Lock aria-hidden="true" />
            Send reset link
          </ButtonLink>
        </Field>
      </FieldSet>
    );
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-6"
      >
        <FieldSet>
          {legend}
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl>
                  <PasswordInput
                    label="New password"
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    rules={PASSWORD_RULES}
                    name={field.name}
                    value={field.value}
                    onValueChange={(value) => field.onChange(value)}
                    onBlur={field.onBlur}
                    disabled={field.disabled}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FieldSet>
        <div className="flex justify-end">
          <Button
            type="submit"
            variant="default"
            disabled={!isDirty || isSubmitting}
          >
            {isSubmitting ? "Changing..." : "Change password"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
