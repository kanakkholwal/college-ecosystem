"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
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
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea, TextareaCount } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  getFeedbackTokenFn,
  submitFeedbackFn,
} from "~/lib/feedback/feedback.fn";
import {
  type FeedbackFormValues,
  type FeedbackType,
  feedbackFormSchema,
  MESSAGE_MAX,
  redactUrl,
} from "~/lib/feedback/shared";
import {
  closeFeedback,
  type FeedbackRequest,
  openFeedback,
  useFeedbackState,
} from "~/lib/feedback/store";
import { useSession } from "~/lib/session";

const TYPES: { value: FeedbackType; label: string; placeholder: string }[] = [
  {
    value: "bug",
    label: "Bug",
    placeholder:
      "I picked semester 5 on my results page and the table stayed blank.",
  },
  {
    value: "idea",
    label: "Idea",
    placeholder: "Let me filter the timetable by room, not only by section.",
  },
  {
    value: "other",
    label: "Other",
    placeholder:
      "The hostel page says 3 rooms are free, but the office says 1.",
  },
];

function headerCopy(request: FeedbackRequest) {
  if (request.auto) {
    return {
      title: "Something went wrong",
      description:
        "Tell us what you were doing when it broke. The error details below go with your note.",
    };
  }
  if (request.context) {
    return {
      title: "Report this problem",
      description:
        "Tell us what you were doing. The error details below go with your note.",
    };
  }
  return {
    title: "Send feedback",
    description:
      "Found a bug or have an idea? It goes straight to the people who build this.",
  };
}

export default function FeedbackDialog() {
  const { open, request, id } = useFeedbackState();
  const { title, description } = headerCopy(request);

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closeFeedback();
      }}
    >
      <ResponsiveDialogContent className="md:max-h-[calc(100dvh-2rem)] md:w-[min(34rem,calc(100vw-2rem))] md:max-w-none md:overflow-y-auto">
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle className="text-pretty">
            {title}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription className="text-pretty">
            {description}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <Suspense fallback={<PanelSkeleton />}>
          <FeedbackPanel key={id} request={request} />
        </Suspense>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function PanelSkeleton() {
  return (
    <div className="mt-5 flex flex-col gap-5" aria-hidden="true">
      <Skeleton className="h-9 w-56 rounded-lg" />
      <Skeleton className="h-32 w-full rounded-lg" />
      <Skeleton className="h-9 w-full rounded-lg" />
    </div>
  );
}

function FeedbackPanel({ request }: { request: FeedbackRequest }) {
  const session = useSession();
  const user = session?.user ?? null;
  const [token, setToken] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  // The server stamps the open time into this token; a submit under 3 seconds later is refused.
  useEffect(() => {
    let live = true;
    getFeedbackTokenFn()
      .then((res) => live && setToken(res.token))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const details = useMemo(
    () => ({
      pageUrl: redactUrl(window.location.href),
      userAgent: navigator.userAgent,
      appVersion:
        (import.meta.env.NEXT_PUBLIC_APP_VERSION as string | undefined) ||
        undefined,
      context: request.context && {
        ...request.context,
        path: request.context.path && redactUrl(request.context.path),
      },
    }),
    [request.context]
  );

  const form = useForm<FeedbackFormValues>({
    resolver: zodResolver(feedbackFormSchema),
    defaultValues: {
      type: request.type ?? "bug",
      message: "",
      email: user?.email ?? "",
    },
  });
  const type = form.watch("type");
  const message = form.watch("message");
  const email = form.watch("email");

  const onSubmit = async (values: FeedbackFormValues) => {
    setError(null);
    if (!navigator.onLine) {
      setError("You're offline. Reconnect, then send it again.");
      return;
    }
    let result: Awaited<ReturnType<typeof submitFeedbackFn>>;
    try {
      result = await submitFeedbackFn({
        data: {
          ...values,
          token: token ?? "",
          website: honeypot.current?.value ?? "",
          ...details,
        },
      });
    } catch {
      result = { ok: false, reason: "failed" };
    }
    if (result.ok) {
      setSent(true);
      return;
    }
    setError(
      result.reason === "rate_limited"
        ? "Too many reports right now. Try again later."
        : "Couldn't send your report. Wait a moment and try again."
    );
  };

  if (sent) return <SentNote email={email || null} />;

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="relative mt-5 flex flex-col gap-5"
      >
        <FieldGroup className="gap-5">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <FormControl>
                  <ToggleGroup
                    variant="segmented"
                    label="Feedback type"
                    value={field.value}
                    onValueChange={(next) => {
                      if (typeof next === "string" && next)
                        field.onChange(next);
                    }}
                    className="w-fit"
                  >
                    {TYPES.map((t) => (
                      <ToggleGroupItem key={t.value} value={t.value}>
                        {t.label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="message"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {type === "bug" ? "What happened?" : "Your message"}
                </FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={5}
                    autoGrow
                    maxRows={12}
                    maxLength={MESSAGE_MAX}
                    placeholder={
                      TYPES.find((t) => t.value === type)?.placeholder ??
                      TYPES[0].placeholder
                    }
                  />
                </FormControl>
                <div className="flex items-start gap-3">
                  <FormDescription>
                    10 to 2000 characters, up to 3 links.
                  </FormDescription>
                  <TextareaCount value={message.length} max={MESSAGE_MAX} />
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {user ? "Reply to" : "Your email (optional)"}
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="email"
                    autoComplete="email"
                    readOnly={Boolean(user)}
                    placeholder="name@nith.ac.in"
                  />
                </FormControl>
                <FormDescription>
                  {user
                    ? "From your account. We only write if we need more detail."
                    : "Leave it if you'd like a reply. We don't add it to any list."}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </FieldGroup>

        {/* Honeypot: off-screen and skipped by keyboard and screen readers; bots fill it. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-[10000px] top-0 size-px overflow-hidden"
        >
          <label>
            Website
            <input
              ref={honeypot}
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              placeholder="https://example.com"
              defaultValue=""
            />
          </label>
        </div>

        <DetailsList
          details={details}
          user={user}
          defaultOpen={Boolean(request.context)}
        />

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl bg-destructive/5 p-3 text-body text-foreground dark:bg-destructive/10"
          >
            <TriangleAlert
              className="mt-0.5 size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            <p>{error}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={closeFeedback}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={form.formState.isSubmitting}
            loadingLabel="Sending"
          >
            Send
          </Button>
        </div>
      </form>
    </Form>
  );
}

type Details = {
  pageUrl: string;
  userAgent: string;
  appVersion?: string;
  context?: FeedbackRequest["context"];
};

function DetailsList({
  details,
  user,
  defaultOpen,
}: {
  details: Details;
  user: { id: string; username?: string | null } | null;
  defaultOpen: boolean;
}) {
  const rows: [string, string | undefined][] = [
    ["Page", details.pageUrl],
    ["Browser", details.userAgent],
    [
      "Account",
      user
        ? `${user.username ? `${user.username}, ` : ""}id ${user.id}`
        : "Not signed in",
    ],
    ["App version", details.appVersion],
    ["Error code", details.context?.code],
    ["Error", details.context?.message],
    ["Digest", details.context?.digest],
    ["Error path", details.context?.path],
  ];

  return (
    <details
      open={defaultOpen}
      className="group rounded-xl bg-card px-3 py-2.5"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md text-body text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        Details we'll include
        <span className="text-caption group-open:hidden">Show</span>
        <span className="hidden text-caption group-open:inline">Hide</span>
      </summary>
      <dl className="mt-2 flex flex-col gap-1.5 text-caption">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="grid grid-cols-[6rem_1fr] gap-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words text-foreground">{value}</dd>
            </div>
          ))}
      </dl>
    </details>
  );
}

function SentNote({ email }: { email: string | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div
      role="status"
      className="mt-5 flex flex-col items-center px-2 py-6 text-center"
    >
      <span className="grid size-12 place-items-center rounded-xl bg-success/10 text-success">
        <CircleCheck className="size-6" aria-hidden="true" />
      </span>
      <h3
        ref={heading}
        tabIndex={-1}
        className="mt-4 text-subheading font-medium text-foreground outline-none"
      >
        Thanks, it's on its way
      </h3>
      <p className="mt-1 max-w-sm text-pretty text-body text-muted-foreground">
        {email
          ? `We read every report and will write to ${email} if we need more.`
          : "We read every report. Without an email we can't reply, but it still helps."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button variant="ghost" onClick={() => openFeedback()}>
          Send another
        </Button>
        <Button onClick={closeFeedback}>Done</Button>
      </div>
    </div>
  );
}
