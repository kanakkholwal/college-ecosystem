"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { useState } from "react";
import { yearLabel } from "@/components/application/notices/labels";
import { ResponsiveAppLogo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  finishOnboardingFn,
  getOnboardingFn,
  type OnboardingData,
} from "~/actions/onboarding";
import { setSpacesAliasFn } from "~/actions/spaces";
import { useServerData } from "~/lib/query";
import { useRouter } from "~/lib/router";

const STEPS = ["Your details", "Your alias", "Spaces to start with"] as const;

export function WelcomePage({ next }: { next: string }) {
  const data = useServerData(["onboarding"], () => getOnboardingFn());
  const queryClient = useQueryClient();
  const { push } = useRouter();
  const [step, setStep] = useState(0);
  const [leaving, setLeaving] = useState(false);

  // Finishing or skipping both mark onboarding done, so the dashboard stops sending them here.
  const finish = async (to: string) => {
    setLeaving(true);
    const result = await finishOnboardingFn();
    if (!result.ok) {
      setLeaving(false);
      return toast.error(result.error);
    }
    queryClient.setQueryData(["onboarding-status"], true);
    push(to);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-8 px-4 pt-6 pb-12 md:pt-10">
      <div className="flex items-center justify-between gap-4">
        <ResponsiveAppLogo />
        <Button
          variant="ghost"
          size="sm"
          disabled={leaving}
          onClick={() => finish(next)}
        >
          Skip for now
        </Button>
      </div>

      <Progress
        value={step + 1}
        max={STEPS.length}
        label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}
        size="sm"
      />

      {step === 0 && <DetailsStep data={data} onNext={() => setStep(1)} />}
      {step === 1 && (
        <AliasStep
          initial={data.alias}
          onBack={() => setStep(0)}
          onNext={() => setStep(2)}
        />
      )}
      {step === 2 && (
        <SpacesStep
          data={data}
          busy={leaving}
          onBack={() => setStep(1)}
          onFinish={finish}
          next={next}
        />
      )}
    </main>
  );
}

function StepHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-balance text-heading font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      <p className="text-pretty text-body-lg text-muted-foreground">{lead}</p>
    </header>
  );
}

function StepActions({
  onBack,
  children,
}: {
  onBack?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      {onBack ? (
        <Button variant="ghost" onClick={onBack}>
          <ChevronLeft aria-hidden="true" />
          Back
        </Button>
      ) : (
        <span />
      )}
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

function DetailsStep({
  data,
  onNext,
}: {
  data: OnboardingData;
  onNext: () => void;
}) {
  const first = data.name.split(/\s+/)[0] || data.name;
  const rows = [
    ["Roll number", data.username.toUpperCase()],
    ["Department", data.department],
    ["Year", data.year ? `${yearLabel(data.year)} year` : "Not sure yet"],
    ["Hostel", data.hostel ?? "Not assigned yet"],
  ] as const;
  return (
    <section className="flex flex-col gap-8">
      <StepHeader
        title={`Welcome, ${first}`}
        lead="We read these from your college account. They decide which results, time tables and notices you see."
      />
      <dl className="grid gap-px overflow-hidden rounded-2xl bg-border/60 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5 bg-card px-4 py-3">
            <dt className="text-caption text-muted-foreground">{label}</dt>
            <dd className="text-body font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-caption text-muted-foreground">
        Something wrong? Your hostel is set by your warden. For anything else,
        use Feedback in the menu and we'll fix it.
      </p>
      <StepActions>
        <Button onClick={onNext}>
          Looks right
          <ArrowRight aria-hidden="true" />
        </Button>
      </StepActions>
    </section>
  );
}

function AliasStep({
  initial,
  onBack,
  onNext,
}: {
  initial: string | null;
  onBack: () => void;
  onNext: () => void;
}) {
  const [value, setValue] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const unchanged = value.trim() === (initial ?? "");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (unchanged && initial) return onNext();
    setBusy(true);
    try {
      const result = await setSpacesAliasFn({ data: value });
      if (!result.ok) return toast.error(result.error);
      toast.success(`You're @${result.data.alias} in Spaces`);
      onNext();
    } catch {
      toast.error("Couldn't save your alias");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-8" noValidate>
      <StepHeader
        title="Pick a name for Spaces"
        lead="Spaces is where students talk. Your posts show this alias instead of your real name."
      />
      <div className="flex flex-col gap-2">
        <label
          htmlFor="welcome-alias"
          className="text-body font-medium text-foreground"
        >
          Alias
        </label>
        <div className="flex items-center gap-2">
          <span className="text-body text-muted-foreground" aria-hidden="true">
            @
          </span>
          <Input
            id="welcome-alias"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
            placeholder="quiet_otter"
            aria-describedby="welcome-alias-help"
          />
        </div>
        <p
          id="welcome-alias-help"
          className="text-caption text-muted-foreground"
        >
          3 to 24 letters, numbers or underscores. Not your roll number. You can
          change it once every 30 days.
        </p>
      </div>
      <StepActions onBack={onBack}>
        {!initial && (
          <Button type="button" variant="ghost" onClick={onNext}>
            Later
          </Button>
        )}
        <Button type="submit" loading={busy} disabled={!value.trim()}>
          Continue
          <ArrowRight aria-hidden="true" />
        </Button>
      </StepActions>
    </form>
  );
}

function SpacesStep({
  data,
  busy,
  onBack,
  onFinish,
  next,
}: {
  data: OnboardingData;
  busy: boolean;
  onBack: () => void;
  onFinish: (to: string) => void;
  next: string;
}) {
  return (
    <section className="flex flex-col gap-8">
      <StepHeader
        title="Spaces to start with"
        lead="Picked for your year and hostel. Open one to look around, or head to your dashboard."
      />
      {data.suggestions.length === 0 ? (
        <p className="text-body text-muted-foreground">
          Spaces will show up here once they're set up.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.suggestions.map((s) => (
            <li key={s.slug}>
              <button
                type="button"
                disabled={busy}
                onClick={() => onFinish(`/spaces/${s.slug}`)}
                className={cn(
                  "flex h-full w-full flex-col gap-1.5 rounded-2xl bg-card p-4 text-left outline-none transition-colors duration-(--duration-fast)",
                  "hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                )}
              >
                <span className="flex items-center justify-between gap-2 text-body font-medium text-foreground">
                  {s.name}
                  <ArrowRight
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </span>
                <span className="text-pretty text-body text-muted-foreground">
                  {s.why}
                </span>
                <span className="mt-auto pt-1 text-caption text-muted-foreground">
                  {s.recentPosts === 0
                    ? "Quiet so far: be the first to post"
                    : `${s.recentPosts} ${s.recentPosts === 1 ? "post" : "posts"} this month`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-caption text-muted-foreground">
        All spaces are on the{" "}
        <button
          type="button"
          disabled={busy}
          onClick={() => onFinish("/spaces")}
          className="rounded-sm underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Spaces page
        </button>
        .
      </p>
      <StepActions onBack={onBack}>
        <Button loading={busy} onClick={() => onFinish(next)}>
          Go to my dashboard
        </Button>
      </StepActions>
    </section>
  );
}
