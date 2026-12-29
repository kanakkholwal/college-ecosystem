import { Lock, Users } from "lucide-react";
import { useEffect, useState } from "react";
import {
  type AnnouncementCategory,
  CATEGORY_LABELS,
  yearLabel,
} from "@/components/application/notices/labels";
import { spaceProse } from "@/components/application/spaces/prose";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import {
  getNoticeFn,
  getNoticeViewerFn,
  listNoticeHostelsFn,
  noticeReachFn,
  saveNoticeFn,
} from "~/actions/notice-board";
import { RELATED_FOR_TYPES } from "~/constants/common.announcement";
import { DEPARTMENTS_LIST } from "~/constants/core.departments";
import { AUDIENCE_ROLES, STUDY_YEARS } from "~/lib/notices/rules";
import { NOTICE_EXPIRY_DAYS, type NoticeInput } from "~/lib/notices/schema";
import { useServerData } from "~/lib/query";
import { useRouter } from "~/lib/router";
import { renderSpaceText } from "~/lib/spaces/render";

const EXPIRY_LABELS: Record<number, string> = {
  1: "1 day",
  3: "3 days",
  7: "1 week",
  14: "2 weeks",
  30: "30 days",
};

function Chips<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T[];
  onChange: (next: T[]) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-body font-medium text-foreground">
        {label}{" "}
        <span className="font-normal text-muted-foreground">
          {value.length ? `(${value.length})` : "(all)"}
        </span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={on}
              onClick={() =>
                onChange(
                  on ? value.filter((v) => v !== o.value) : [...value, o.value]
                )
              }
              className={cn(
                "h-8 rounded-full px-3 text-caption font-medium outline-none transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring",
                on
                  ? "bg-foreground text-background"
                  : "bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Post or edit a notice. CRs see their audience locked to their own department and year. */
export function NoticeComposer({ id }: { id?: string }) {
  const viewer = useServerData(["notices/viewer"], () => getNoticeViewerFn());
  const hostelOptions = useServerData(["notices/hostels"], () =>
    listNoticeHostelsFn()
  );
  const existing = useServerData(["notices/edit", id ?? ""], () =>
    id ? getNoticeFn({ data: id }) : Promise.resolve(null)
  );
  const { push } = useRouter();

  const [values, setValues] = useState<NoticeInput>(() => ({
    title: existing?.title ?? "",
    content: existing?.content ?? "",
    relatedFor:
      (existing?.category as NoticeInput["relatedFor"]) ?? "academics",
    urgency: existing?.urgency ?? "normal",
    pinned: existing?.pinned ?? false,
    expiresInDays: 7,
    audienceDepartments: existing?.audience.departments ?? [],
    audienceYears: existing?.audience.years ?? [],
    audienceHostels: existing?.audience.hostels.map((h) => h.id) ?? [],
    audienceRoles: existing?.audience.roles ?? [],
  }));
  const [reach, setReach] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof NoticeInput>(key: K, value: NoticeInput[K]) =>
    setValues((v) => ({ ...v, [key]: value }));
  const isCr = viewer.kind === "cr" && !viewer.isAdmin;

  // Live reach as the audience changes; debounced so chip clicks don't each hit the server.
  const { audienceDepartments, audienceYears, audienceHostels, audienceRoles } =
    values;
  useEffect(() => {
    const audience = isCr
      ? {
          departments: [viewer.department],
          years: viewer.year ? [viewer.year] : [],
          hostels: [],
          roles: [],
        }
      : {
          departments: audienceDepartments,
          years: audienceYears,
          hostels: audienceHostels,
          roles: audienceRoles,
        };
    const timer = setTimeout(() => {
      noticeReachFn({ data: audience })
        .then(setReach)
        .catch(() => setReach(null));
    }, 300);
    return () => clearTimeout(timer);
  }, [
    isCr,
    viewer.department,
    viewer.year,
    audienceDepartments,
    audienceYears,
    audienceHostels,
    audienceRoles,
  ]);

  if (!viewer.kind) {
    return (
      <p className="mx-auto mt-10 max-w-xl rounded-2xl bg-card p-5 text-body text-muted-foreground">
        Only staff and class representatives can post notices.
      </p>
    );
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await saveNoticeFn({ data: { id: id ?? null, values } });
      if (result.ok) {
        toast.success(id ? "Notice updated" : "Notice posted");
        push(`/notice-board/${result.data.id}`);
      } else toast.error(result.error);
    } catch {
      toast.error("Couldn't publish the notice");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="@container mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-8 pb-16 md:px-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-heading-sm font-semibold text-foreground">
          {id ? "Edit notice" : "Post a notice"}
        </h1>
        <p className="text-body text-muted-foreground">
          It reaches only the people you pick below, and comes down on its own.
        </p>
      </header>

      <form onSubmit={submit} className="flex flex-col gap-6">
        <section className="flex flex-col gap-5 rounded-3xl bg-card p-5 sm:p-6">
          <Field>
            <FieldLabel htmlFor="notice-title">Title</FieldLabel>
            <Input
              id="notice-title"
              value={values.title}
              maxLength={140}
              placeholder="Mid-semester exam timetable is out"
              onChange={(e) => set("title", e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="notice-body">Details</FieldLabel>
            <Tabs defaultValue="write" variant="segment" size="sm">
              <TabsList>
                <TabsTrigger value="write">Write</TabsTrigger>
                <TabsTrigger value="preview">Preview</TabsTrigger>
              </TabsList>
              <TabsContent value="write">
                <Textarea
                  id="notice-body"
                  value={values.content}
                  maxLength={8000}
                  rows={8}
                  placeholder="Markdown works: **bold**, lists, links."
                  onChange={(e) => set("content", e.target.value)}
                />
              </TabsContent>
              <TabsContent value="preview">
                <div
                  className={cn(
                    spaceProse,
                    "min-h-40 rounded-xl bg-background p-4"
                  )}
                  // Same docvia renderer the server uses: raw HTML escaped, unsafe URLs dropped.
                  // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitised renderer output
                  dangerouslySetInnerHTML={{
                    __html: renderSpaceText(values.content || "_Nothing yet_"),
                  }}
                />
              </TabsContent>
            </Tabs>
          </Field>
          <div className="grid gap-5 @xl:grid-cols-2">
            <Field>
              <FieldLabel>Category</FieldLabel>
              <Select
                value={values.relatedFor}
                onValueChange={(v) =>
                  v && set("relatedFor", v as NoticeInput["relatedFor"])
                }
                items={RELATED_FOR_TYPES.map((c) => ({
                  value: c,
                  label: CATEGORY_LABELS[c as AnnouncementCategory],
                }))}
              >
                <SelectTrigger aria-label="Category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RELATED_FOR_TYPES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORY_LABELS[c as AnnouncementCategory]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Urgency</FieldLabel>
              <ToggleGroup
                type="single"
                variant="segmented"
                label="Urgency"
                value={values.urgency}
                onValueChange={(v) =>
                  typeof v === "string" &&
                  v &&
                  set("urgency", v as NoticeInput["urgency"])
                }
                className="w-full *:flex-1"
              >
                <ToggleGroupItem value="normal">Normal</ToggleGroupItem>
                <ToggleGroupItem value="important">Important</ToggleGroupItem>
                <ToggleGroupItem value="urgent">Urgent</ToggleGroupItem>
              </ToggleGroup>
            </Field>
          </div>
          <Field>
            <FieldLabel>Comes down after</FieldLabel>
            <ToggleGroup
              type="single"
              variant="segmented"
              label="Expiry"
              value={String(values.expiresInDays)}
              onValueChange={(v) =>
                typeof v === "string" && v && set("expiresInDays", Number(v))
              }
              className="w-full *:flex-1"
            >
              {NOTICE_EXPIRY_DAYS.map((d) => (
                <ToggleGroupItem key={d} value={String(d)}>
                  {EXPIRY_LABELS[d]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {id && (
              <FieldDescription>Counted from when you save.</FieldDescription>
            )}
          </Field>
          {viewer.isAdmin && (
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-muted/60 p-4">
              <span
                id="notice-pin-label"
                className="flex flex-col text-body text-foreground"
              >
                Pin to the top
                <span className="text-caption text-muted-foreground">
                  Stays above every other notice until it expires.
                </span>
              </span>
              <Switch
                aria-labelledby="notice-pin-label"
                checked={values.pinned}
                onCheckedChange={(c) => set("pinned", !!c)}
              />
            </div>
          )}
        </section>

        <section
          aria-labelledby="audience-title"
          className="flex flex-col gap-5 rounded-3xl bg-card p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="audience-title"
              className="text-body-lg font-semibold text-foreground"
            >
              Who sees it
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-caption font-medium text-primary">
              <Users className="size-3.5" aria-hidden="true" />
              {reach === null
                ? "Counting…"
                : `Reaches about ${reach} ${reach === 1 ? "person" : "people"}`}
            </span>
          </div>
          {isCr ? (
            <p className="flex items-start gap-2 text-body text-muted-foreground">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              As a CR, your notices go to {viewer.department}
              {viewer.year ? `, ${yearLabel(viewer.year)} year` : ""}.
            </p>
          ) : (
            <>
              <p className="text-caption text-muted-foreground">
                Leave a group empty to include everyone in it.
              </p>
              <Chips
                label="Departments"
                options={DEPARTMENTS_LIST.map((d) => ({
                  value: d.name,
                  label: d.short,
                }))}
                value={values.audienceDepartments}
                onChange={(v) => set("audienceDepartments", v)}
              />
              <Chips
                label="Year"
                options={STUDY_YEARS.map((y) => ({
                  value: y,
                  label: `${yearLabel(y)} year`,
                }))}
                value={values.audienceYears}
                onChange={(v) => set("audienceYears", v)}
              />
              {hostelOptions.length > 0 && (
                <Chips
                  label="Hostels"
                  options={hostelOptions.map((h) => ({
                    value: h.id,
                    label: h.name,
                  }))}
                  value={values.audienceHostels}
                  onChange={(v) => set("audienceHostels", v)}
                />
              )}
              <Chips
                label="Roles"
                options={AUDIENCE_ROLES.map((r) => ({
                  value: r.value as string,
                  label: r.label,
                }))}
                value={values.audienceRoles}
                onChange={(v) => set("audienceRoles", v)}
              />
            </>
          )}
        </section>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => push(id ? `/notice-board/${id}` : "/notice-board")}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={busy}
            disabled={
              values.title.trim().length < 5 ||
              values.content.trim().length < 10
            }
          >
            {id ? "Save changes" : "Post notice"}
          </Button>
        </div>
      </form>
    </div>
  );
}
