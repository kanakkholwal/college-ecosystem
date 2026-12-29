"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  FieldDescription,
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
import { PasswordInput } from "@/components/ui/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { authClient } from "~/auth/client";
import { genderSchema, ROLES } from "~/constants";
import { DEPARTMENTS_LIST } from "~/constants/core.departments";
import { useRouter } from "~/lib/router";
import { orgConfig } from "~/project.config";
import { MULTI_SELECT_ONE_ROW, roleLabel } from "../shared";

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "not_specified", label: "Not specified" },
] as const;

const userSchema = z.object({
  name: z.string().trim().min(2, "Enter their full name"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Use at least 8 characters"),
  gender: genderSchema,
  department: z.string().min(1, "Choose a department"),
  other_roles: z.array(z.string()),
});

type Values = z.infer<typeof userSchema>;

export function NewUserForm({ basePath }: { basePath: string }) {
  const router = useRouter();
  const form = useForm<Values>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      gender: "not_specified",
      department: "",
      other_roles: [],
    },
  });
  const submitting = form.formState.isSubmitting;

  async function onSubmit(values: Values) {
    const email = values.email.toLowerCase();
    const { data, error } = await authClient.admin.createUser({
      name: values.name,
      email,
      password: values.password,
      role: "user",
      data: {
        gender: values.gender,
        other_roles: values.other_roles,
        username: email.split("@")[0],
        department: values.department,
      },
    });
    if (error || !data) {
      toast.error(error?.message || "Couldn't create the account");
      return;
    }
    toast.success(`Created ${values.name}'s account`);
    router.push(`${basePath}/${data.user.id}`);
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-8"
        noValidate
      >
        <FieldSet>
          <FieldLegend>Account</FieldLegend>
          <FieldDescription>
            How they sign in for the first time.
          </FieldDescription>
          <FieldGroup className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full name</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      placeholder="Aarav Sharma"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="off"
                      placeholder={`name@${orgConfig.domain}`}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Their username becomes the part before the @.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Starting password</FormLabel>
                  <FormControl>
                    <PasswordInput
                      label="Starting password"
                      autoComplete="new-password"
                      placeholder="8 or more characters"
                      name={field.name}
                      value={field.value}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                    />
                  </FormControl>
                  <FormDescription>
                    At least 8 characters. Share it with them privately.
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
          <FieldLegend>Department and roles</FieldLegend>
          <FieldGroup className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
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
                      {DEPARTMENTS_LIST.map((dept) => (
                        <SelectItem key={dept.name} value={dept.name}>
                          {dept.name}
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
              name="other_roles"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Roles</FormLabel>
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
          </FieldGroup>
        </FieldSet>

        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="ghost"
            disabled={submitting}
            onClick={() => router.push(basePath)}
          >
            Cancel
          </Button>
          <Button type="submit" variant="default" disabled={submitting}>
            {submitting ? "Creating..." : "Create account"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
