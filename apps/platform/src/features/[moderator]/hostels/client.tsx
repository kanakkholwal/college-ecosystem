"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "~/lib/router";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "@/components/ui/toast";
import type z from "zod";
import { Download, Ellipsis, Plus } from "lucide-react";
import { ResponsiveDialog } from "@/components/common/responsive-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "@/components/ui/multi-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { createHostel, importHostelsFromSite } from "~/actions/hostel.core";
import {
  createHostelSchema,
  IN_CHARGES_EMAILS,
} from "~/constants/hostel_n_outpass";
import { callAction } from "~/lib/call-action";

const GENDERS = [
  { value: "male", label: "Boys" },
  { value: "female", label: "Girls" },
  { value: "guest_hostel", label: "Guests" },
] as const;

const ADMIN_ROLES = ["warden", "mmca", "assistant_warden"] as const;
type AdminRole = (typeof ADMIN_ROLES)[number];

// The chief warden is campus-wide, not a hostel administrator, and fails the schema's role enum.
const ADMIN_OPTIONS = IN_CHARGES_EMAILS.flatMap((inCharge) =>
  (ADMIN_ROLES as readonly string[]).includes(inCharge.role)
    ? [{ ...inCharge, role: inCharge.role as AdminRole }]
    : []
);

export function CreateHostelForm() {
  const form = useForm<z.infer<typeof createHostelSchema>>({
    resolver: zodResolver(createHostelSchema),
    defaultValues: {
      name: "",
      slug: "",
      gender: "male",
      administrators: [],
      warden: {
        name: "",
        email: "",
        userId: null,
      },
      students: [],
    },
  });
  const gender = useWatch({ control: form.control, name: "gender" });
  const router = useRouter();
  const handleSubmit = async (data: z.infer<typeof createHostelSchema>) => {
    const res = await callAction(() => createHostel(data));
    if (res.ok) {
      toast.success(`${data.name} added`);
      form.reset();
      router.refresh();
    } else {
      toast.error(res.error);
    }
  };

  const pending = form.formState.isSubmitting;

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        className="flex flex-col gap-8 py-2"
        noValidate
      >
        <FieldSet>
          <FieldLegend>Building</FieldLegend>
          <FieldGroup className="gap-5">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hostel name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Kailash Boys Hostel"
                      type="text"
                      autoCapitalize="words"
                      autoComplete="off"
                      autoCorrect="off"
                      {...field}
                      onChange={(e) => {
                        const value = e.target.value;
                        form.setValue(
                          "slug",
                          value
                            .trim()
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/^-|-$/g, "")
                        );
                        field.onChange(e);
                      }}
                      disabled={pending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="gender"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Residents</FormLabel>
                  <FormControl>
                    <ToggleGroup
                      type="single"
                      variant="segmented"
                      label="Residents"
                      value={field.value}
                      onValueChange={(value) => value && field.onChange(value)}
                      disabled={pending}
                      className="w-full *:flex-1"
                    >
                      {GENDERS.map((item) => (
                        <ToggleGroupItem value={item.value} key={item.value}>
                          {item.label}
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
          <FieldLegend>Staff</FieldLegend>
          <FieldGroup className="gap-5">
            <div className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
              <FormField
                control={form.control}
                name="warden.name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Warden name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Dr. Rakesh Sharma"
                        type="text"
                        autoCapitalize="words"
                        autoComplete="off"
                        autoCorrect="off"
                        {...field}
                        disabled={pending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="warden.email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Warden email</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="warden.kbh@nith.ac.in"
                        type="email"
                        inputMode="email"
                        autoCapitalize="none"
                        autoComplete="off"
                        autoCorrect="off"
                        {...field}
                        disabled={pending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="administrators"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Administrators</FormLabel>
                  <FormControl>
                    <MultiSelect
                      className="w-full"
                      maxChips={2}
                      options={ADMIN_OPTIONS.filter(
                        (inCharge) =>
                          inCharge.gender === "not_specified" ||
                          inCharge.gender === gender
                      ).map((inCharge) => ({
                        value: inCharge.email,
                        label: inCharge.email,
                      }))}
                      value={field.value.map((role) => role.email)}
                      onValueChange={(values) => {
                        field.onChange(
                          values.map((email) => ({
                            email,
                            role: ADMIN_OPTIONS.find(
                              (inCharge) => inCharge.email === email
                            )?.role,
                            userId: null,
                          }))
                        );
                      }}
                      labels={{ placeholder: "Assistant wardens and MMCA" }}
                    />
                  </FormControl>
                  <FormDescription>
                    Only in-charges for this kind of hostel are listed.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </FieldGroup>
        </FieldSet>

        <div className="flex justify-end">
          <Button type="submit" variant="default" disabled={pending}>
            {pending ? "Adding hostel" : "Add hostel"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

function useImportFromSite() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const run = async () => {
    setLoading(true);
    const toastId = toast.loading("Importing hostels");
    const res = await callAction(importHostelsFromSite);
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error, { id: toastId });
      return;
    }
    toast.success(res.data || "Hostels imported", { id: toastId });
    router.refresh();
  };
  return { run, loading };
}

export function ImportFromSiteButton() {
  const { run, loading } = useImportFromSite();
  return (
    <Button variant="default" onClick={run} disabled={loading}>
      {loading ? "Importing hostels" : "Import from college site"}
    </Button>
  );
}

/** Add hostel as the primary action; the rare site import sits in a menu. */
export function HostelDirectoryActions() {
  const { run, loading } = useImportFromSite();
  return (
    <>
      <ResponsiveDialog
        title="Add a hostel"
        description="Add a building to campus accommodation."
        className="max-h-[90dvh] overflow-y-auto"
        btnProps={{
          variant: "default",
          children: (
            <>
              <Plus aria-hidden="true" /> Add hostel
            </>
          ),
        }}
      >
        <CreateHostelForm />
      </ResponsiveDialog>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon"
              aria-label="More hostel actions"
              loading={loading}
            />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuItem onClick={run} disabled={loading}>
            <Download aria-hidden="true" />
            Import from college site
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
