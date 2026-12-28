"use client";

import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  CircleSlash,
  FileSpreadsheet,
  UploadCloud,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { callAction } from "../_components/call-action";
import {
  AlertTile,
  CountTile,
  ErrorTable,
  FRAME,
  JobProgress,
  StatStrip,
  Stepper,
  TILE,
} from "../_components/job-ui";
import {
  type ImportRow,
  importFreshersChunk,
  previewFreshersImport,
  type SkippedRow,
} from "./actions";

const STEPS = [
  { label: "Upload", hint: "An .xlsx sheet" },
  { label: "Map columns", hint: "Match headers to fields" },
  { label: "Review", hint: "Check before saving" },
  { label: "Import", hint: "Create the records" },
];
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 3000;
const CHUNK = 100;
const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const NOT_MAPPED = "__none__";

type MapField = "name" | "rollNo" | "gender";
const FIELDS: {
  key: MapField;
  label: string;
  required: boolean;
  hint: string;
}[] = [
  {
    key: "rollNo",
    label: "Roll number",
    required: true,
    hint: "e.g. 25bcs001",
  },
  { key: "name", label: "Student name", required: true, hint: "Full name" },
  {
    key: "gender",
    label: "Gender",
    required: false,
    hint: "male/female or M/F; blank becomes not specified",
  },
];

const SYNONYMS: Record<
  MapField,
  { exact: string[]; contains: string[]; avoid: string[] }
> = {
  rollNo: {
    exact: ["roll no", "roll number", "rollno", "roll", "roll no."],
    contains: ["roll", "enrol"],
    avoid: [],
  },
  name: {
    exact: ["name", "student name", "full name", "name of student"],
    contains: ["name"],
    avoid: ["father", "mother", "guardian", "branch", "course", "file"],
  },
  gender: { exact: ["gender", "sex"], contains: ["gender", "sex"], avoid: [] },
};

type Mapping = Record<MapField, string>;
type Sheet = {
  fileName: string;
  size: number;
  headers: string[];
  rows: string[][];
};
type Phase = "upload" | "map" | "review" | "import" | "summary";

function guessMapping(headers: string[]): Mapping {
  const normal = headers.map((h) =>
    h
      .toLowerCase()
      .replace(/[_\s]+/g, " ")
      .trim()
  );
  const pick = (field: MapField) => {
    const { exact, contains, avoid } = SYNONYMS[field];
    const exactIdx = normal.findIndex((h) => exact.includes(h));
    if (exactIdx >= 0) return headers[exactIdx];
    const looseIdx = normal.findIndex(
      (h) =>
        contains.some((c) => h.includes(c)) && !avoid.some((a) => h.includes(a))
    );
    return looseIdx >= 0 ? headers[looseIdx] : "";
  };
  return { rollNo: pick("rollNo"), name: pick("name"), gender: pick("gender") };
}

function toGender(value: string): ImportRow["gender"] {
  const v = value.trim().toLowerCase();
  if (v === "male" || v === "m") return "male";
  if (v === "female" || v === "f") return "female";
  return "not_specified";
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function toErrorRows(rows: SkippedRow[]) {
  return rows.map((r) => ({
    rollNo: `${r.rollNo || "(empty)"}, row ${r.row}`,
    error: r.reason,
  }));
}

export function FreshersImporter({ scrapeHref }: { scrapeHref: string }) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [mapping, setMapping] = useState<Mapping>({
    name: "",
    rollNo: "",
    gender: "",
  });
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [plan, setPlan] = useState<{
    ready: ImportRow[];
    skipped: SkippedRow[];
  } | null>(null);
  const [progress, setProgress] = useState({ done: 0, imported: 0 });
  const [report, setReport] = useState<{
    imported: number;
    skipped: SkippedRow[];
    failed: SkippedRow[];
    cancelled: boolean;
    stoppedBy: string | null;
  } | null>(null);
  const cancelRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setPhase("upload");
    setSheet(null);
    setFileError(null);
    setPlan(null);
    setReport(null);
    setCheckError(null);
    setMapping({ name: "", rollNo: "", gender: "" });
    if (inputRef.current) inputRef.current.value = "";
  };

  const readFile = async (file: File | undefined) => {
    setFileError(null);
    if (!file) return;
    if (
      !file.name.toLowerCase().endsWith(".xlsx") ||
      (file.type && file.type !== XLSX_MIME)
    ) {
      setFileError(
        `"${file.name}" isn't an .xlsx workbook. Save it as Excel Workbook (.xlsx) and try again.`
      );
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileError(
        `"${file.name}" is ${formatBytes(file.size)}; the limit is ${formatBytes(MAX_BYTES)}.`
      );
      return;
    }
    setReading(true);
    try {
      const { readSheet } = await import("read-excel-file/browser");
      const raw = await readSheet(file);
      const cells = raw
        .map((row) =>
          row.map((cell) => (cell == null ? "" : String(cell).trim()))
        )
        .filter((row) => row.some((cell) => cell !== ""));
      const headers = (cells[0] ?? []).map((h, i) => h || `Column ${i + 1}`);
      const rows = cells.slice(1);
      if (headers.length === 0 || rows.length === 0) {
        setFileError(
          "The first sheet needs a header row and at least one student row."
        );
        return;
      }
      if (rows.length > MAX_ROWS) {
        setFileError(
          `The sheet has ${rows.length.toLocaleString("en-IN")} rows; split it into files of ${MAX_ROWS.toLocaleString("en-IN")} or fewer.`
        );
        return;
      }
      if (new Set(headers).size !== headers.length) {
        setFileError(
          "Two columns share the same header. Rename one so each column can be mapped."
        );
        return;
      }
      setSheet({ fileName: file.name, size: file.size, headers, rows });
      setMapping(guessMapping(headers));
      setPhase("map");
    } catch {
      setFileError(
        "Couldn't read that workbook. It may be password protected or damaged."
      );
    } finally {
      setReading(false);
    }
  };

  const mappedRows = (): ImportRow[] => {
    if (!sheet) return [];
    const idx = (field: MapField) =>
      mapping[field] ? sheet.headers.indexOf(mapping[field]) : -1;
    const [n, r, g] = [idx("name"), idx("rollNo"), idx("gender")];
    return sheet.rows.map((row, i) => ({
      row: i + 2,
      name: n >= 0 ? (row[n] ?? "") : "",
      rollNo: r >= 0 ? (row[r] ?? "") : "",
      gender: g >= 0 ? toGender(row[g] ?? "") : "not_specified",
    }));
  };

  const mappingComplete = FIELDS.every((f) => !f.required || mapping[f.key]);
  const mappingClash =
    new Set(Object.values(mapping).filter(Boolean)).size !==
    Object.values(mapping).filter(Boolean).length;

  const check = async () => {
    setChecking(true);
    setCheckError(null);
    const rows = mappedRows();
    const res = await callAction(() => previewFreshersImport(rows));
    setChecking(false);
    if (!res.ok) {
      setCheckError(res.error);
      return;
    }
    setPlan(res.data);
    setPhase("review");
  };

  const runImport = async () => {
    if (!plan) return;
    cancelRef.current = false;
    setPhase("import");
    setProgress({ done: 0, imported: 0 });
    toast.info(`Importing ${plan.ready.length} students`);
    const failed: SkippedRow[] = [];
    const skipped = [...plan.skipped];
    let imported = 0;
    let done = 0;
    let stoppedBy: string | null = null;
    for (let i = 0; i < plan.ready.length; i += CHUNK) {
      if (cancelRef.current) break;
      const chunk = plan.ready.slice(i, i + CHUNK);
      const res = await callAction(() => importFreshersChunk(chunk));
      // Later chunks would hit the same outage; leave them as "not sent" instead of failing each.
      if (!res.ok && res.outage) {
        stoppedBy = res.error;
        toast.error("Import stopped: a server is unreachable");
        break;
      }
      if (res.ok) {
        imported += res.data.imported;
        skipped.push(...res.data.skipped);
      } else {
        failed.push(
          ...chunk.map((r) => ({
            row: r.row,
            rollNo: r.rollNo,
            reason: res.error,
          }))
        );
      }
      done += chunk.length;
      setProgress({ done, imported });
    }
    const notSent = plan.ready.slice(done).map((r) => ({
      row: r.row,
      rollNo: r.rollNo,
      reason: stoppedBy
        ? "Not sent, import stopped by an outage"
        : "Not sent, import was cancelled",
    }));
    setReport({
      imported,
      skipped: skipped.sort((a, b) => a.row - b.row),
      failed: [...failed, ...notSent],
      cancelled: cancelRef.current,
      stoppedBy,
    });
    setPhase("summary");
  };

  // Summary sits past the last step so every step shows as done.
  const stepIndex = { upload: 0, map: 1, review: 2, import: 3, summary: 4 }[
    phase
  ];
  const preview = phase === "map" ? mappedRows().slice(0, 5) : [];
  // Without items the trigger would show the raw NOT_MAPPED sentinel.
  const columnItems = [
    { value: NOT_MAPPED, label: "Not mapped" },
    ...(sheet?.headers ?? []).map((h) => ({ value: h, label: h })),
  ];
  const unknownGender =
    plan?.ready.filter((r) => r.gender === "not_specified").length ?? 0;

  return (
    <section aria-label="Import freshers" className="flex flex-col gap-6">
      <Stepper steps={STEPS} current={stepIndex} label="Import steps" />

      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {phase === "upload" && (
            <div className="flex flex-col gap-4">
              <div className={FRAME}>
                <label
                  htmlFor="freshers-file"
                  className={cn(
                    TILE,
                    "flex cursor-pointer flex-col items-center gap-3 px-6 py-14 text-center transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring",
                    dragging
                      ? "bg-primary/5 dark:bg-primary/10"
                      : "hover:bg-muted dark:hover:bg-muted",
                    reading && "pointer-events-none opacity-60"
                  )}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    readFile(e.dataTransfer.files?.[0]);
                  }}
                >
                  <span className="grid size-12 place-items-center rounded-xl bg-card text-primary">
                    <UploadCloud className="size-6" aria-hidden="true" />
                  </span>
                  <span className="text-body-lg font-medium text-foreground">
                    {reading
                      ? "Reading workbook"
                      : dragging
                        ? "Drop to upload"
                        : "Choose or drop an Excel file"}
                  </span>
                  <span className="max-w-md text-body text-muted-foreground">
                    The first sheet&apos;s first row must be headers. Nothing is
                    saved until the Import step.
                  </span>
                  <span className="mt-2 inline-flex h-9 items-center gap-2 rounded-lg bg-foreground px-4 text-body font-medium text-background">
                    <FileSpreadsheet className="size-4" aria-hidden="true" />
                    Choose file
                  </span>
                  <input
                    ref={inputRef}
                    id="freshers-file"
                    type="file"
                    accept={`.xlsx,${XLSX_MIME}`}
                    className="sr-only"
                    disabled={reading}
                    onChange={(e) => readFile(e.target.files?.[0])}
                  />
                </label>
              </div>
              {fileError && (
                <AlertTile title="Couldn't use that file">
                  {fileError}
                </AlertTile>
              )}
            </div>
          )}

          {phase === "map" && sheet && (
            <div className="flex flex-col gap-8">
              <FieldSet>
                <FieldLegend>Match columns to fields</FieldLegend>
                <FieldDescription>
                  Guessed from the headers. Columns found:{" "}
                  {sheet.headers.join(", ")}.
                </FieldDescription>
                <FieldGroup className="grid gap-x-6 gap-y-5 @2xl:grid-cols-3">
                  {FIELDS.map((field) => (
                    <Field key={field.key}>
                      <FieldLabel htmlFor={`map-${field.key}`}>
                        {field.label}
                        {field.required ? (
                          <span className="text-destructive">
                            *<span className="sr-only"> required</span>
                          </span>
                        ) : (
                          <span className="font-normal text-muted-foreground">
                            (optional)
                          </span>
                        )}
                      </FieldLabel>
                      <Select
                        value={mapping[field.key] || NOT_MAPPED}
                        items={columnItems}
                        onValueChange={(value) =>
                          setMapping((prev) => ({
                            ...prev,
                            [field.key]: value === NOT_MAPPED ? "" : value,
                          }))
                        }
                      >
                        <SelectTrigger
                          id={`map-${field.key}`}
                          className="w-full"
                        >
                          <SelectValue
                            placeholder="Not mapped"
                            className="truncate text-left"
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {columnItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldDescription>{field.hint}</FieldDescription>
                    </Field>
                  ))}
                </FieldGroup>
              </FieldSet>
              {mappingClash && (
                <AlertTile title="Two fields use the same column">
                  Each column can map to one field only.
                </AlertTile>
              )}

              <section
                aria-labelledby="import-preview-heading"
                className={cn(FRAME, "flex flex-col gap-1")}
              >
                <h3
                  id="import-preview-heading"
                  className="px-4 pt-3 pb-2 text-body-lg font-medium text-foreground"
                >
                  Preview{" "}
                  <span className="text-body font-normal text-muted-foreground">
                    first {preview.length} of{" "}
                    {sheet.rows.length.toLocaleString("en-IN")} rows
                  </span>
                </h3>
                <div className={cn(TILE, "overflow-x-auto")}>
                  <table className="w-full min-w-md text-left text-body">
                    <thead className="text-caption text-muted-foreground">
                      <tr>
                        <th scope="col" className="h-10 px-4 font-medium">
                          Row
                        </th>
                        <th scope="col" className="h-10 px-4 font-medium">
                          Roll number
                        </th>
                        <th scope="col" className="h-10 px-4 font-medium">
                          Name
                        </th>
                        <th scope="col" className="h-10 px-4 font-medium">
                          Gender
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {preview.map((row) => (
                        <tr key={row.row}>
                          <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                            {row.row}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-foreground">
                            {row.rollNo || <Missing />}
                          </td>
                          <td className="max-w-48 truncate px-4 py-2.5 text-foreground">
                            {row.name || <Missing />}
                          </td>
                          <td className="px-4 py-2.5 text-foreground">
                            {row.gender === "not_specified"
                              ? "Not specified"
                              : row.gender === "male"
                                ? "Male"
                                : "Female"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {checking && (
                <JobProgress
                  done={0}
                  total={null}
                  label={`Checking ${sheet.rows.length.toLocaleString("en-IN")} rows against the database`}
                />
              )}
              {checkError && (
                <AlertTile title="Couldn't check the rows">
                  {checkError}
                </AlertTile>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={reset} disabled={checking}>
                  Choose another file
                </Button>
                <Button
                  variant="default"
                  onClick={check}
                  disabled={!mappingComplete || mappingClash || checking}
                >
                  Check rows
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {phase === "review" && plan && sheet && (
            <div className="flex flex-col gap-4">
              <StatStrip label="Import plan" columns={3}>
                <CountTile
                  label="Will be created"
                  value={plan.ready.length}
                  tone="success"
                />
                <CountTile
                  label="Will be skipped"
                  value={plan.skipped.length}
                  tone={plan.skipped.length > 0 ? "warning" : "neutral"}
                />
                <CountTile
                  label="Gender not specified"
                  value={unknownGender}
                  className="col-span-2 @xl:col-span-1"
                />
              </StatStrip>
              <AlertTile tone="info" title="What importing does">
                <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
                  <li>
                    Creates one record per ready row with no semesters, and
                    branch, batch and programme read from the roll number.
                  </li>
                  <li>
                    Existing records are never overwritten; they are listed as
                    skipped.
                  </li>
                  <li>
                    New records get results once you scrape the Freshers list.
                  </li>
                </ul>
              </AlertTile>
              {plan.skipped.length > 0 && (
                <ErrorTable errors={toErrorRows(plan.skipped)} />
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => setPhase("map")}>
                  Back to mapping
                </Button>
                <Button
                  variant="default"
                  onClick={runImport}
                  disabled={plan.ready.length === 0}
                >
                  Import {plan.ready.length.toLocaleString("en-IN")} students
                </Button>
              </div>
            </div>
          )}

          {phase === "import" && plan && (
            <div className="flex flex-col gap-4" aria-live="polite">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h2 className="text-subheading font-medium text-foreground">
                  Importing students
                </h2>
                <Button
                  variant="outline"
                  onClick={() => {
                    cancelRef.current = true;
                    toast.info("Stopping after the current batch");
                  }}
                >
                  Cancel
                </Button>
              </div>
              <div className={cn(FRAME, "flex flex-col gap-1")}>
                <div className="rounded-xl bg-background p-4 dark:bg-popover">
                  <JobProgress
                    done={progress.done}
                    total={plan.ready.length}
                    label="Rows sent"
                  />
                </div>
                <dl
                  aria-label="Import progress"
                  className="grid grid-cols-2 gap-1 @xl:grid-cols-3"
                >
                  <CountTile label="Sent" value={progress.done} />
                  <CountTile
                    label="Created"
                    value={progress.imported}
                    tone="success"
                  />
                  <CountTile
                    label="Remaining"
                    value={plan.ready.length - progress.done}
                    className="col-span-2 @xl:col-span-1"
                  />
                </dl>
              </div>
              <p className="text-caption text-muted-foreground">
                Sent in batches of {CHUNK}. Cancelling stops before the next
                batch; rows already sent stay created.
              </p>
            </div>
          )}

          {phase === "summary" && report && (
            <div className="flex flex-col gap-4" aria-live="polite">
              <AlertTile
                tone={
                  report.stoppedBy
                    ? "destructive"
                    : report.cancelled
                      ? "neutral"
                      : "success"
                }
                icon={
                  report.stoppedBy
                    ? CircleAlert
                    : report.cancelled
                      ? CircleSlash
                      : CheckCircle2
                }
                title={
                  report.stoppedBy
                    ? "Import stopped"
                    : report.cancelled
                      ? "Import cancelled"
                      : "Import finished"
                }
              >
                <p>
                  {report.imported.toLocaleString("en-IN")} records created from{" "}
                  {sheet?.fileName}.
                </p>
                {report.stoppedBy && (
                  <p className="text-foreground">
                    {report.stoppedBy} Running the import again skips records
                    that were already created.
                  </p>
                )}
              </AlertTile>
              <StatStrip label="Import results" columns={3}>
                <CountTile
                  label="Created"
                  value={report.imported}
                  tone="success"
                />
                <CountTile
                  label="Skipped"
                  value={report.skipped.length}
                  tone={report.skipped.length > 0 ? "warning" : "neutral"}
                />
                <CountTile
                  label="Failed"
                  value={report.failed.length}
                  tone={report.failed.length > 0 ? "destructive" : "neutral"}
                  className="col-span-2 @xl:col-span-1"
                />
              </StatStrip>
              {report.failed.length + report.skipped.length > 0 && (
                <ErrorTable
                  errors={toErrorRows([...report.failed, ...report.skipped])}
                />
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={reset}>
                  Import another file
                </Button>
                {report.imported > 0 && (
                  <ButtonLink href={scrapeHref} variant="default">
                    Scrape their results
                    <ArrowRight aria-hidden="true" />
                  </ButtonLink>
                )}
              </div>
            </div>
          )}
        </div>

        <SheetFacts
          sheet={sheet}
          onRemove={phase === "import" ? undefined : reset}
        />
      </div>
    </section>
  );
}

function Missing() {
  return <span className="text-destructive">Missing</span>;
}

function SheetFacts({
  sheet,
  onRemove,
}: {
  sheet: Sheet | null;
  onRemove?: () => void;
}) {
  const rows = [
    { label: "Format", value: "Excel workbook (.xlsx)" },
    { label: "Size limit", value: formatBytes(MAX_BYTES) },
    { label: "Row limit", value: MAX_ROWS.toLocaleString("en-IN") },
    { label: "Required", value: "Roll number, name" },
    { label: "Optional", value: "Gender" },
  ];
  return (
    <aside
      aria-labelledby="sheet-facts-heading"
      className={cn(FRAME, "flex flex-col gap-1 @5xl:sticky @5xl:top-4")}
    >
      <h2
        id="sheet-facts-heading"
        className="px-4 pt-3 pb-2 text-body-lg font-medium text-foreground"
      >
        {sheet ? "Your sheet" : "What the sheet needs"}
      </h2>
      {sheet && (
        <div
          className={cn(TILE, "flex items-center justify-between gap-3 p-3")}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-card text-success">
              <FileSpreadsheet className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-body font-medium text-foreground">
                {sheet.fileName}
              </p>
              <p className="text-caption text-muted-foreground">
                {formatBytes(sheet.size)},{" "}
                {sheet.rows.length.toLocaleString("en-IN")} rows,{" "}
                {sheet.headers.length} columns
              </p>
            </div>
          </div>
          {onRemove && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onRemove}
              aria-label="Remove file and start over"
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
      <dl
        className={cn(
          TILE,
          "flex flex-col divide-y divide-border px-4 py-1 text-body"
        )}
      >
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-3 py-2.5"
          >
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="text-right text-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
