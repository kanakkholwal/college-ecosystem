"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  ChevronDown,
  CircleCheck,
  FileUp,
  Loader2,
  TriangleAlert,
} from "lucide-react";
import { useRouter } from "~/lib/router";
import { useId, useState, useTransition } from "react";
import { toast } from "@/components/ui/toast";
import type { z } from "zod";
import type { courseSchemaByOCR } from "~/constants/common.course";
import { DEPARTMENTS_LIST } from "~/constants/core.departments";
import { importCourses } from "../actions";
import {
  type CourseFormValues,
  courseFormSchema,
  EMPTY_COURSE,
} from "./schema";

type Extracted = z.infer<typeof courseSchemaByOCR>;
type Candidate = {
  uid: string;
  values: CourseFormValues;
  problem: string | null;
};

const MAX_FILE_BYTES = 8 * 1024 * 1024;

function matchDepartment(raw: string) {
  const needle = raw.trim().toLowerCase();
  const match = DEPARTMENTS_LIST.find(
    (d) =>
      d.name.toLowerCase() === needle ||
      d.short.toLowerCase() === needle ||
      d.code === needle
  );
  return match?.name ?? raw.trim();
}

function toCandidate(course: Extracted): Candidate {
  const values: CourseFormValues = {
    ...EMPTY_COURSE,
    name: course.name ?? "",
    code: course.code ?? "",
    department: matchDepartment(course.department ?? ""),
    type: course.type ?? "",
    credits: Number.isInteger(course.credits) ? course.credits : Number.NaN,
    outcomes: (course.outcomes ?? []).map((value) => ({ value })),
    chapters: (course.chapters ?? []).map((c) => ({
      title: c.title,
      lectures: Number.isInteger(c.lectures) ? c.lectures : 0,
      topics: (c.topics ?? []).join("\n"),
    })),
  };
  const parsed = courseFormSchema.safeParse(values);
  return {
    uid: crypto.randomUUID(),
    values,
    problem: parsed.success
      ? null
      : `${parsed.error.issues[0].path.join(" ")}: ${parsed.error.issues[0].message}`,
  };
}

/** Admin-only: the parsing API rejects everyone else. */
export default function ImportCourses({
  onReview,
}: {
  onReview: (values: CourseFormValues) => void;
}) {
  const router = useRouter();
  const inputId = useId();
  const [file, setFile] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [extracting, setExtracting] = useState(false);
  const [isSaving, startSaving] = useTransition();

  const onFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    setCandidates(null);
    setFile(null);
    if (!picked) return;
    if (picked.size > MAX_FILE_BYTES) {
      toast.error("Pick a file under 8 MB");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () =>
      setFile(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(picked);
  };

  const extract = async () => {
    if (!file) return;
    setExtracting(true);
    try {
      const response = await fetch("/api/parsing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files: [file], type: "courses" }),
      });
      const data = (await response.json()) as {
        error?: string;
        courses?: Extracted[];
      };
      if (!response.ok || data.error) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Extraction failed"
        );
      }
      const list = (data.courses ?? []).map(toCandidate);
      setCandidates(list);
      setSelected(
        new Set(list.flatMap((c, i) => (c.problem === null ? [i] : [])))
      );
      if (list.length === 0) toast.error("No courses found in that document");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't read the document"
      );
    } finally {
      setExtracting(false);
    }
  };

  const toggle = (index: number, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(index);
      else next.delete(index);
      return next;
    });

  const saveSelected = () => {
    if (!candidates) return;
    const items = [...selected].map((i) => candidates[i].values);
    startSaving(async () => {
      const { saved, failed } = await importCourses(items);
      if (saved.length) {
        toast.success(
          `Saved ${saved.length} ${saved.length === 1 ? "course" : "courses"}`
        );
      }
      if (failed.length) {
        toast.error(
          `Couldn't save ${failed.join(", ")}. Review them in the form.`
        );
      }
      setCandidates((prev) =>
        prev ? prev.filter((c) => !saved.includes(c.values.code)) : prev
      );
      setSelected(new Set());
      router.refresh();
    });
  };

  return (
    <details className="group">
      <summary className="flex h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl bg-card px-5 outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-3">
          <FileUp className="size-4 text-muted-foreground" aria-hidden="true" />
          <span className="text-body font-medium text-foreground">
            Import from a syllabus document
          </span>
          <span className="text-caption text-muted-foreground">
            PDF or image
          </span>
        </span>
        <ChevronDown
          className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="flex flex-col gap-6 pt-6 pb-2">
        <Field>
          <FieldLabel htmlFor={inputId}>Document</FieldLabel>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              id={inputId}
              type="file"
              accept="image/*,application/pdf"
              placeholder="syllabus-ece-2024.pdf"
              onChange={onFile}
              className="min-w-0 flex-1"
            />
            <Button
              type="button"
              variant="default"
              onClick={extract}
              disabled={!file || extracting}
            >
              {extracting && (
                <Loader2 className="animate-spin" aria-hidden="true" />
              )}
              {extracting ? "Reading document..." : "Find courses"}
            </Button>
          </div>
          <FieldDescription>
            PDF or image under 8 MB. Extraction can take up to a minute. Nothing
            is saved until you choose.
          </FieldDescription>
        </Field>

        {candidates && candidates.length > 0 && (
          <div className="flex flex-col gap-3">
            <h2 className="text-body font-medium text-foreground">
              {candidates.length} found, {selected.size} selected
            </h2>
            <ul className="flex flex-col gap-1 rounded-2xl bg-card p-1">
              {candidates.map((candidate, index) => {
                const ready = candidate.problem === null;
                return (
                  <li
                    key={candidate.uid}
                    className="flex flex-col gap-3 rounded-xl bg-background p-3 shadow-(--surface-shadow) sm:flex-row sm:items-center dark:bg-popover"
                  >
                    <label className="flex min-w-0 flex-1 items-center gap-3">
                      <Checkbox
                        checked={selected.has(index)}
                        disabled={!ready || isSaving}
                        onCheckedChange={(on) => toggle(index, on === true)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body font-medium text-foreground">
                          <span className="font-mono">
                            {candidate.values.code || "No code"}
                          </span>{" "}
                          {candidate.values.name || "Untitled"}
                        </span>
                        <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
                          {ready ? (
                            <>
                              <CircleCheck
                                className="size-3.5 text-success"
                                aria-hidden="true"
                              />
                              Ready, {candidate.values.chapters.length} units
                            </>
                          ) : (
                            <>
                              <TriangleAlert
                                className="size-3.5 text-warning"
                                aria-hidden="true"
                              />
                              Needs review: {candidate.problem}
                            </>
                          )}
                        </span>
                      </span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onReview(candidate.values)}
                    >
                      Review in form
                    </Button>
                  </li>
                );
              })}
            </ul>
            <div className="flex justify-end">
              <Button
                type="button"
                variant="default"
                disabled={selected.size === 0 || isSaving}
                onClick={saveSelected}
              >
                {isSaving && (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                )}
                Save {selected.size}{" "}
                {selected.size === 1 ? "course" : "courses"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
