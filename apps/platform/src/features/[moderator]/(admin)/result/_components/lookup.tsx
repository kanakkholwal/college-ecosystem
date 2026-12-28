"use client";

import { formatDistanceToNow } from "date-fns";
import {
  ArrowUpRight,
  CheckCircle2,
  CircleDashed,
  DownloadCloud,
  SearchX,
  Search,
  X,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "@/components/ui/toast";
import { EmptyNote } from "@/components/application/dashboard/primitives";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import {
  addResultFromSite,
  deleteStoredResult,
  findStoredResult,
  previewResultFromSite,
  type ResultSummary,
  refreshStoredResult,
} from "../actions";
import { callAction } from "./call-action";
import {
  AlertTile,
  FRAME,
  InlineError,
  JobProgress,
  StatusPill,
  TILE,
} from "./job-ui";
import { RecordMenu } from "./record-menu";
import { useResultTools } from "./tools-context";

type LookupState =
  | { status: "idle" }
  | { status: "loading"; message: string }
  | { status: "stored"; result: ResultSummary }
  | { status: "preview"; result: ResultSummary }
  | { status: "missing"; rollNo: string }
  | { status: "deleted"; rollNo: string }
  | { status: "error"; error: string };

export const LOOKUP_ID = "lookup";

export function ResultLookup() {
  const { lookupRequest, reloadCounts } = useResultTools();
  const [rollNo, setRollNo] = useState("");
  const [state, setState] = useState<LookupState>({ status: "idle" });
  const [isPending, startTransition] = useTransition();
  const busy = isPending || state.status === "loading";

  const runStep = (message: string, step: () => Promise<LookupState>) => {
    setState({ status: "loading", message });
    startTransition(async () => setState(await step()));
  };

  const lookUp = (raw: string) => {
    const value = raw.trim();
    if (!value) return;
    runStep("Looking up the database", async () => {
      const res = await callAction(() => findStoredResult(value));
      if (!res.ok) return { status: "error", error: res.error };
      return res.data
        ? { status: "stored", result: res.data }
        : { status: "missing", rollNo: value.toLowerCase() };
    });
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per request from a record menu
  useEffect(() => {
    if (!lookupRequest) return;
    setRollNo(lookupRequest.rollNo);
    lookUp(lookupRequest.rollNo);
    document
      .getElementById(LOOKUP_ID)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [lookupRequest]);

  const current =
    state.status === "stored" || state.status === "preview"
      ? state.result.rollNo
      : state.status === "missing"
        ? state.rollNo
        : rollNo.trim();

  const save = (target: string, message: string) =>
    runStep(message, async () => {
      const res = await callAction(() => addResultFromSite(target));
      if (res.ok) reloadCounts();
      return res.ok
        ? { status: "stored", result: res.data }
        : { status: "error", error: res.error };
    });

  return (
    <section
      id={LOOKUP_ID}
      aria-labelledby="lookup-heading"
      className="flex scroll-mt-6 flex-col gap-4"
    >
      <div className="min-w-0 space-y-1">
        <h2
          id="lookup-heading"
          className="text-subheading font-medium text-foreground"
        >
          Find a student
        </h2>
        <p className="text-body text-muted-foreground">
          Look up one roll number to preview, add, refresh, email or delete its
          record.
        </p>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          lookUp(rollNo);
        }}
      >
        <Label htmlFor="lookup-roll" className="sr-only">
          Roll number
        </Label>
        <InputGroup size="lg" className="flex-1">
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            id="lookup-roll"
            placeholder="Roll number, e.g. 21bcs001"
            value={rollNo}
            onChange={(e) => setRollNo(e.target.value)}
            className="font-mono"
            autoComplete="off"
            spellCheck={false}
          />
          {rollNo && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear search"
                onClick={() => {
                  setRollNo("");
                  if (!busy) setState({ status: "idle" });
                }}
              >
                <X aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        <Button
          variant="dark"
          size="lg"
          type="submit"
          disabled={busy || !rollNo.trim()}
        >
          Look up
        </Button>
      </form>

      <div aria-live="polite">
        {state.status !== "idle" && (
          <div className={FRAME}>
            <div className={cn(TILE, "p-5")}>
              {state.status === "loading" && (
                <JobProgress done={0} total={null} label={state.message} />
              )}
              {state.status === "error" && (
                <InlineError>{state.error}</InlineError>
              )}
              {state.status === "deleted" && (
                <AlertTile tone="success" title={`Deleted ${state.rollNo}`}>
                  Run Recalculate ranks to close the gap it leaves.
                </AlertTile>
              )}
              {state.status === "missing" && (
                <EmptyNote
                  className="bg-transparent py-6"
                  icon={<SearchX aria-hidden="true" />}
                  title={`${state.rollNo} isn't in the database`}
                  description="Preview the college site's copy first, or fetch and save it straight away."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          runStep(
                            "Fetching from the college site",
                            async () => {
                              const res = await callAction(() =>
                                previewResultFromSite(state.rollNo)
                              );
                              return res.ok
                                ? { status: "preview", result: res.data }
                                : { status: "error", error: res.error };
                            }
                          )
                        }
                      >
                        Preview from site
                      </Button>
                      <Button
                        variant="default"
                        disabled={busy}
                        onClick={() =>
                          save(state.rollNo, "Fetching and saving")
                        }
                      >
                        <DownloadCloud aria-hidden="true" />
                        Fetch and save
                      </Button>
                    </div>
                  }
                />
              )}
              {(state.status === "stored" || state.status === "preview") && (
                <ResultSummaryCard
                  result={state.result}
                  saved={state.status === "stored"}
                  actions={
                    state.status === "stored" ? (
                      <>
                        <ButtonLink
                          variant="outline"
                          size="sm"
                          href={`/results/${state.result.rollNo}`}
                          target="_blank"
                          prefetch={false}
                        >
                          Public page
                          <ArrowUpRight aria-hidden="true" />
                        </ButtonLink>
                        <RecordMenu
                          rollNo={current}
                          disabled={busy}
                          onRefresh={() =>
                            runStep(
                              "Refreshing from the college site",
                              async () => {
                                const res = await callAction(() =>
                                  refreshStoredResult(current)
                                );
                                if (res.ok) {
                                  toast.success("Result refreshed");
                                  reloadCounts();
                                }
                                return res.ok
                                  ? { status: "stored", result: res.data }
                                  : { status: "error", error: res.error };
                              }
                            )
                          }
                          onDelete={() =>
                            runStep("Deleting", async () => {
                              const res = await callAction(() =>
                                deleteStoredResult(current)
                              );
                              if (res.ok) reloadCounts();
                              return res.ok
                                ? { status: "deleted", rollNo: current }
                                : { status: "error", error: res.error };
                            })
                          }
                        />
                      </>
                    ) : (
                      <Button
                        variant="default"
                        size="sm"
                        disabled={busy}
                        onClick={() => save(current, "Saving")}
                      >
                        <DownloadCloud aria-hidden="true" />
                        Save to database
                      </Button>
                    )
                  }
                />
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function ResultSummaryCard({
  result,
  saved,
  actions,
}: {
  result: ResultSummary;
  saved: boolean;
  actions: React.ReactNode;
}) {
  const facts = [
    { label: "Latest CGPI", value: result.latestCgpi?.toFixed(2) ?? "N/A" },
    { label: "Semesters", value: result.semesters.toLocaleString("en-IN") },
    {
      label: "College rank",
      value: result.collegeRank ? `#${result.collegeRank}` : "N/A",
    },
    {
      label: "Updated",
      value: result.updatedAt
        ? formatDistanceToNow(new Date(result.updatedAt), { addSuffix: true })
        : "N/A",
    },
  ];
  return (
    <article className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-body-lg font-medium text-foreground">
              {result.name}
            </h3>
            {saved ? (
              <StatusPill
                label="Saved"
                Icon={CheckCircle2}
                tone="text-success"
              />
            ) : (
              <StatusPill
                label="Preview, not saved"
                Icon={CircleDashed}
                tone="text-warning"
              />
            )}
          </div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
            <span className="font-mono text-foreground">{result.rollNo}</span>
            <span>{result.branch}</span>
            <span>
              {result.programme}, batch {result.batch}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </header>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 @xl:grid-cols-4">
        {facts.map((fact) => (
          <div key={fact.label} className="flex min-w-0 flex-col gap-1">
            <dt className="text-caption text-muted-foreground">{fact.label}</dt>
            <dd className="truncate font-heading text-subheading font-medium tabular-nums text-foreground">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
