"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bug,
  ChevronDown,
  CircleCheck,
  ExternalLink,
  Lightbulb,
  type LucideIcon,
  MessageCircle,
  TriangleAlert,
} from "lucide-react";
import {
  type ReactNode,
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea, TextareaCount } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import {
  getFeedbackTokenFn,
  submitFeedbackFn,
} from "~/lib/feedback/feedback.fn";
import {
  type FeedbackFormValues,
  type FeedbackType,
  feedbackFormSchema,
  MAX_URLS,
  MESSAGE_MAX,
  MESSAGE_MIN,
  redactUrl,
} from "~/lib/feedback/shared";
import {
  closeFeedback,
  type FeedbackRequest,
  openFeedback,
  useFeedbackState,
} from "~/lib/feedback/store";
import { useSession } from "~/lib/session";
import { appConfig } from "~/project.config";

const TYPES: {
  value: FeedbackType;
  label: string;
  icon: LucideIcon;
  fieldLabel: string;
  placeholder: string;
}[] = [
  {
    value: "bug",
    label: "Bug",
    icon: Bug,
    fieldLabel: "What happened?",
    placeholder:
      "I picked semester 5 on my results page and the table stayed blank.",
  },
  {
    value: "idea",
    label: "Idea",
    icon: Lightbulb,
    fieldLabel: "What would help?",
    placeholder: "Let me filter the timetable by room, not only by section.",
  },
  {
    value: "other",
    label: "Other",
    icon: MessageCircle,
    fieldLabel: "Your message",
    placeholder:
      "The hostel page says 3 rooms are free, but the office says 1.",
  },
];

const COUNT_WARN_AT = Math.floor(MESSAGE_MAX * 0.9);

function headerCopy(request: FeedbackRequest) {
  if (request.auto || request.context) {
    return {
      title: request.auto ? "Something went wrong" : "Report this problem",
      description:
        "Tell us what you were doing. We'll attach the error details.",
    };
  }
  return {
    title: "Send feedback",
    description: "Bugs and ideas go straight to the people who build this.",
  };
}

export default function FeedbackDrawer() {
  const { open, request, id } = useFeedbackState();
  const desktop = useMediaQuery("(min-width: 768px)");
  const { title, description } = headerCopy(request);

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        if (!next) closeFeedback();
      }}
      direction={desktop ? "right" : "bottom"}
    >
      {/* Only the body scrolls: the surface loses its scroll and padding. */}
      <DrawerContent
        handle={!desktop}
        className="data-[vaul-drawer-direction=right]:w-[27rem] *:data-[slot=drawer-surface]:overflow-hidden *:data-[slot=drawer-surface]:p-0"
      >
        <DrawerHeader
          className={cn("shrink-0 gap-1 px-6 pr-14", desktop ? "pt-6" : "pt-3")}
        >
          <DrawerTitle className="text-pretty text-subheading">
            {title}
          </DrawerTitle>
          <DrawerDescription className="text-pretty text-body">
            {description}
          </DrawerDescription>
        </DrawerHeader>
        <Suspense fallback={<PanelSkeleton />}>
          <FeedbackPanel key={id} request={request} />
        </Suspense>
        <DrawerClose className={desktop ? "top-5 right-5" : "top-2 right-4"} />
      </DrawerContent>
    </Drawer>
  );
}

const bodyClass =
  "flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-6 pt-5 pb-6";
const footerClass =
  "flex shrink-0 items-center justify-end gap-2 px-6 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]";

function PanelSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-hidden="true">
      <div className={bodyClass}>
        <Skeleton className="h-8 w-52 rounded-md" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-28 rounded-sm" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
        <Skeleton className="h-4 w-40 rounded-sm" />
      </div>
      <div className={footerClass}>
        <Skeleton className="h-9 w-20 rounded-lg" />
        <Skeleton className="h-9 w-20 rounded-lg" />
      </div>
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
  const current = TYPES.find((t) => t.value === type) ?? TYPES[0];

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
        className="relative flex min-h-0 flex-1 flex-col"
      >
        <div className={bodyClass}>
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <ToggleGroup
                    variant="segmented"
                    size="sm"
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
                        <t.icon aria-hidden="true" />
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
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>{current.fieldLabel}</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={5}
                    autoGrow
                    maxRows={12}
                    maxLength={MESSAGE_MAX}
                    placeholder={current.placeholder}
                  />
                </FormControl>
                <div className="flex items-start gap-3">
                  {fieldState.error ? (
                    <FormMessage className="text-caption" />
                  ) : (
                    <FormDescription className="text-caption">
                      At least {MESSAGE_MIN} characters, up to {MAX_URLS} links.
                    </FormDescription>
                  )}
                  <TextareaCount
                    value={message.length}
                    max={MESSAGE_MAX}
                    className={cn(
                      "text-caption",
                      message.length >= COUNT_WARN_AT && "text-warning-strong"
                    )}
                  />
                </div>
              </FormItem>
            )}
          />

          {user?.email ? (
            <p className="text-caption text-muted-foreground">
              We'll reply to {user.email}
            </p>
          ) : (
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email (optional)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      autoComplete="email"
                      placeholder="name@nith.ac.in"
                    />
                  </FormControl>
                  <FormDescription className="text-caption">
                    Only if you'd like a reply. We don't add it to any list.
                  </FormDescription>
                  <FormMessage className="text-caption" />
                </FormItem>
              )}
            />
          )}

          <DetailsToggle
            details={details}
            user={user}
            defaultOpen={Boolean(request.context)}
            action={
              <Button
                variant="raw"
                href={githubIssueUrl(current, message, details)}
                target="_blank"
                rel="noopener noreferrer"
                className="gap-1 rounded-sm text-caption text-muted-foreground hover:text-foreground"
              >
                Open a GitHub issue
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </Button>
            }
          />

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
        </div>

        <div className={footerClass}>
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

// A public issue, so the account id and email stay out; the person reviews it on GitHub before posting.
function githubIssueUrl(
  type: (typeof TYPES)[number],
  message: string,
  details: Details
) {
  const text = message.trim();
  const facts: [string, string | undefined][] = [
    ["Type", type.label],
    ["Page", details.pageUrl],
    ["Browser", details.userAgent],
    ["App version", details.appVersion],
    ["Error code", details.context?.code],
    ["Error", details.context?.message],
    ["Digest", details.context?.digest],
    ["Error path", details.context?.path],
  ];
  const body = [
    text,
    "",
    "---",
    ...facts.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
  ].join("\n");
  const params = new URLSearchParams({
    title: text.split("\n")[0].slice(0, 80) || `${type.label} report`,
    body: body.trimStart(),
  });
  if (type.value === "bug") params.set("labels", "bug");
  if (type.value === "idea") params.set("labels", "enhancement");
  return `${appConfig.githubRepo}/issues/new?${params}`;
}

function DetailsToggle({
  details,
  user,
  defaultOpen,
  action,
}: {
  details: Details;
  user: { id: string; username?: string | null } | null;
  defaultOpen: boolean;
  action?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const listId = useId();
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
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Button
          type="button"
          variant="raw"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((v) => !v)}
          className="w-fit gap-1 rounded-sm text-caption text-muted-foreground hover:text-foreground"
        >
          Details we'll include
          <ChevronDown
            className={cn(
              "size-3.5 motion-safe:transition-transform",
              open && "rotate-180"
            )}
            aria-hidden="true"
          />
        </Button>
        {action}
      </div>
      <dl
        id={listId}
        hidden={!open}
        className="flex flex-col gap-2 text-caption"
      >
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words text-foreground">{value}</dd>
            </div>
          ))}
      </dl>
    </div>
  );
}

function SentNote({ email }: { email: string | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        role="status"
        className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center"
      >
        <span className="grid size-12 place-items-center rounded-full bg-success/10 text-success">
          <CircleCheck className="size-6" aria-hidden="true" />
        </span>
        <h3
          ref={heading}
          tabIndex={-1}
          className="mt-4 text-body-lg font-medium text-foreground outline-none"
        >
          Thanks, it's on its way
        </h3>
        <p className="mt-1 max-w-xs text-pretty text-body text-muted-foreground">
          {email
            ? `We'll write to ${email} if we need more.`
            : "Without an email we can't reply, but it still helps."}
        </p>
      </div>
      <div className={footerClass}>
        <Button variant="ghost" onClick={() => openFeedback()}>
          Send another
        </Button>
        <Button onClick={closeFeedback}>Close</Button>
      </div>
    </div>
  );
}
