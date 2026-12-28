"use client";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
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
import { MultiSelect } from "@/components/ui/multi-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy } from "lucide-react";
import { useRouter } from "~/lib/router";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "@/components/ui/toast";
import * as z from "zod";
import { updateUser } from "~/actions/dashboard.admin";
import { genderSchema, ROLES } from "~/constants";
import { DEPARTMENTS_LIST } from "~/constants/core.departments";
import { IN_CHARGES_EMAILS, toHostelId } from "~/constants/hostel_n_outpass";
import { MULTI_SELECT_ONE_ROW, roleLabel } from "../shared";

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "not_specified", label: "Not specified" },
] as const;

const PRIMARY_ROLES = ["user", "admin"];

const IN_CHARGE_OPTIONS = Array.from(
  new Map(IN_CHARGES_EMAILS.map((entry) => [entry.email, entry])).values()
);

const formSchema = z.object({
  displayUsername: z.string().max(60, "Keep it under 60 characters"),
  department: z.string().min(1, "Choose a department"),
  // Select can't hold null, so "no hostel" is NO_HOSTEL here and null once saved.
  hostelId: z.string(),
  gender: genderSchema,
  role: z.string().min(1),
  other_roles: z.array(z.string()),
  other_emails: z.array(z.string().email()),
});

type FormValues = z.infer<typeof formSchema>;

type EditableUser = Omit<FormValues, "hostelId"> & {
  id: string;
  name: string;
  hostelId: string | null;
};

const NOT_SET = "not_specified";
const NO_HOSTEL = "none";

function toValues(user: EditableUser): FormValues {
  return {
    displayUsername:
      user.displayUsername === NOT_SET ? "" : user.displayUsername,
    department: user.department,
    hostelId: toHostelId(user.hostelId) ?? NO_HOSTEL,
    gender: user.gender,
    role: user.role,
    other_roles: user.other_roles,
    other_emails: user.other_emails,
  };
}

function diff(before: string[], after: string[]) {
  return {
    added: after.filter((item) => !before.includes(item)),
    removed: before.filter((item) => !after.includes(item)),
  };
}

function withCurrent(options: string[], current: string) {
  return current && !options.includes(current)
    ? [current, ...options]
    : options;
}

export function UserAccessForm({
  user,
  hostels,
}: {
  user: EditableUser;
  hostels: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(() => toValues(user));
  const [pendingValues, setPendingValues] = useState<FormValues | null>(null);
  const [saving, startSaving] = useTransition();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: saved,
  });
  const dirty = form.formState.isDirty;

  const accessChanges = (values: FormValues) => {
    const lines: string[] = [];
    if (values.role !== saved.role) {
      lines.push(
        `Primary role changes from ${roleLabel(saved.role)} to ${roleLabel(values.role)}.`
      );
    }
    const roles = diff(saved.other_roles, values.other_roles);
    if (roles.added.length)
      lines.push(`Gains: ${roles.added.map(roleLabel).join(", ")}.`);
    if (roles.removed.length)
      lines.push(`Loses: ${roles.removed.map(roleLabel).join(", ")}.`);
    const emails = diff(saved.other_emails, values.other_emails);
    if (emails.added.length)
      lines.push(`Links in-charge email: ${emails.added.join(", ")}.`);
    if (emails.removed.length)
      lines.push(`Unlinks: ${emails.removed.join(", ")}.`);
    return lines;
  };

  const save = (values: FormValues) =>
    startSaving(async () => {
      const result = await updateUser(user.id, {
        ...values,
        displayUsername: values.displayUsername.trim() || NOT_SET,
        hostelId: toHostelId(values.hostelId),
      });
      if (!result) {
        toast.error("Changes weren't saved. Check your access and try again.");
        return;
      }
      setPendingValues(null);
      setSaved(values);
      form.reset(values);
      toast.success(`Saved changes to ${user.name}`);
      router.refresh();
    });

  const onSubmit = (values: FormValues) => {
    if (accessChanges(values).length > 0) setPendingValues(values);
    else save(values);
  };

  const changes = pendingValues ? accessChanges(pendingValues) : [];

  // Select shows the raw value (a Mongo id, a lowercase role) unless items map it to a label.
  const hostelItems = [
    { value: NO_HOSTEL, label: "Not a resident" },
    ...hostels.map((hostel) => ({ value: hostel.id, label: hostel.name })),
  ];
  if (!hostelItems.some((item) => item.value === saved.hostelId)) {
    hostelItems.push({ value: saved.hostelId, label: "Current hostel" });
  }
  const roleItems = withCurrent(PRIMARY_ROLES, saved.role).map((role) => ({
    value: role,
    label: roleLabel(role),
  }));

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-8"
        aria-label={`Edit ${user.name}`}
      >
        <FieldSet>
          <FieldLegend>Profile</FieldLegend>
          <FieldGroup className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
            <FormField
              control={form.control}
              name="displayUsername"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display name</FormLabel>
                  <FormControl>
                    <Input placeholder="Aarav S." {...field} />
                  </FormControl>
                  <FormDescription>
                    Shown on their public profile.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="department"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Department</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue
                          placeholder="Electronics and Communication Engineering"
                          className="truncate text-left"
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {withCurrent(
                        DEPARTMENTS_LIST.map((d) => d.name),
                        saved.department
                      ).map((name) => (
                        <SelectItem key={name} value={name}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="hostelId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hostel</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    items={hostelItems}
                  >
                    <FormControl>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue
                          placeholder="Himgiri Boys Hostel"
                          className="truncate text-left"
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {hostelItems.map((hostel) => (
                        <SelectItem key={hostel.value} value={hostel.value}>
                          {hostel.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {hostels.length === 0
                      ? "Hostels couldn't load, so only Not a resident is available."
                      : "Also updates their hostel student record."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="gender"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Gender</FormLabel>
                  <FormControl>
                    <ToggleGroup
                      type="single"
                      label="Gender"
                      value={field.value}
                      onValueChange={(value) => value && field.onChange(value)}
                      className="flex w-fit"
                    >
                      {GENDERS.map((gender) => (
                        <ToggleGroupItem
                          key={gender.value}
                          value={gender.value}
                        >
                          {field.value === gender.value && (
                            <Check aria-hidden="true" />
                          )}
                          {gender.label}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </FieldGroup>
        </FieldSet>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend>Access</FieldLegend>
          <FieldGroup className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Primary role</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    items={roleItems}
                  >
                    <FormControl>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue
                          placeholder="User"
                          className="truncate text-left"
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {roleItems.map((role) => (
                        <SelectItem key={role.value} value={role.value}>
                          {role.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Admin can manage every user, including this page.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="other_roles"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Other roles</FormLabel>
                  <FormControl>
                    <MultiSelect
                      options={ROLES.map((role) => ({
                        value: role,
                        label: roleLabel(role),
                      }))}
                      value={field.value}
                      onValueChange={field.onChange}
                      labels={{ placeholder: "Student, Faculty" }}
                      maxChips={2}
                      className={MULTI_SELECT_ONE_ROW}
                    />
                  </FormControl>
                  <FormDescription>
                    Each role opens its own dashboard.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="other_emails"
              render={({ field }) => (
                <FormItem className="@2xl:col-span-2">
                  <FormLabel>Linked in-charge emails</FormLabel>
                  <FormControl>
                    <MultiSelect
                      options={IN_CHARGE_OPTIONS.map((entry) => ({
                        value: entry.email,
                        label: `${entry.email} (${roleLabel(entry.role)})`,
                      }))}
                      value={field.value}
                      onValueChange={field.onChange}
                      labels={{ placeholder: "wardenhimgiri@nith.ac.in" }}
                      maxChips={2}
                      className={MULTI_SELECT_ONE_ROW}
                    />
                  </FormControl>
                  <FormDescription>
                    A linked warden or administrator email gives this account
                    in-charge access to that hostel.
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
            {dirty ? "You have unsaved changes." : "All changes saved."}
          </p>
          <Button
            type="button"
            variant="ghost"
            disabled={!dirty || saving}
            onClick={() => form.reset(saved)}
          >
            Discard
          </Button>
          <Button type="submit" variant="default" disabled={!dirty || saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>

      <AlertDialog
        open={pendingValues !== null}
        onOpenChange={(open) => !open && !saving && setPendingValues(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-subheading font-medium">
              Change access for {user.name}?
            </AlertDialogTitle>
            <AlertDialogDescription
              render={
                <div className="flex flex-col gap-3 text-body text-muted-foreground" />
              }
            >
              <ul className="flex list-disc flex-col gap-1 pl-5 text-foreground">
                {changes.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p>
                Dashboards and permissions follow within about a minute. Their
                current sessions stay signed in.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <Button
              variant="default"
              disabled={saving}
              onClick={() => pendingValues && save(pendingValues)}
            >
              {saving ? "Saving..." : "Change access"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Form>
  );
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          toast.error(`Couldn't copy the ${label}`);
        }
      }}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
    </Button>
  );
}
