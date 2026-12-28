"use client";

import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { useId, useMemo, useState } from "react";
import { readSheet as readXlsxFile } from "read-excel-file/browser";
import {
  ToolbarSearch,
  ToolbarSegments,
} from "@/components/application/hostel/toolbar";
import {
  DataFrame,
  FigureStrip,
  FileDrop,
  FrameFooter,
  Notice,
  Pill,
  Stepper,
  TableFrame,
  Td,
  Th,
} from "@/components/application/hostel/ui";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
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
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  importResidents,
  previewResidentImport,
  type ResidentImportRow,
  type ResidentImportRowResult,
} from "~/actions/hostel.core";
import { callAction } from "~/lib/call-action";
import { useRouter } from "~/lib/router";

export function ResidentToolbar() {
  return (
    <>
      <ToolbarSearch
        id="resident-search"
        label="Search residents"
        placeholder="Name, roll number or room, e.g. 23BEC001"
      />
      <ToolbarSegments
        param="status"
        label="Outpass access"
        options={[
          { value: "active", label: "Allowed" },
          { value: "banned", label: "Barred" },
        ]}
      />
      <ToolbarSegments
        param="room"
        label="Room"
        allLabel="Any room"
        options={[
          { value: "assigned", label: "Room set" },
          { value: "unknown", label: "Not set" },
        ]}
      />
    </>
  );
}

type Mapping = { rollNo: string; name: string; cgpi: string };

const STATUS_WORD: Record<ResidentImportRowResult["status"], string> = {
  new: "New resident",
  update: "Updates CGPI",
  move: "Moves here",
  invalid: "Problem",
  duplicate: "Duplicate",
};

const STEPS = ["Upload", "Match columns", "Review", "Done"];

const guess = (headers: string[], test: (h: string) => boolean) =>
  headers.find((h) => test(h.toLowerCase())) ?? "";

const isProblem = (row: ResidentImportRowResult) =>
  row.status === "invalid" || row.status === "duplicate";

export function ImportResidents({ slug }: { slug: string }) {
  const router = useRouter();
  const fileId = useId();
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<unknown[][]>([]);
  const [mapping, setMapping] = useState<Mapping>({
    rollNo: "",
    name: "",
    cgpi: "",
  });
  const [preview, setPreview] = useState<ResidentImportRowResult[] | null>(
    null
  );
  const [problemsOnly, setProblemsOnly] = useState(false);
  const [busy, setBusy] = useState<"check" | "import" | null>(null);
  const [result, setResult] = useState<{
    written: number;
    failed: ResidentImportRowResult[];
  } | null>(null);

  const reset = () => {
    setFileName("");
    setHeaders([]);
    setRows([]);
    setPreview(null);
    setResult(null);
    setProblemsOnly(false);
    setMapping({ rollNo: "", name: "", cgpi: "" });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const [head, ...body] = await readXlsxFile(file);
      const names = head.map((h) => String(h ?? "").trim());
      const data = body.filter((r) =>
        r.some((c) => c !== null && String(c).trim() !== "")
      );
      if (data.length === 0) {
        toast.error("That sheet has a header row but no data");
        return;
      }
      setFileName(file.name);
      setHeaders(names);
      setRows(data);
      setPreview(null);
      setResult(null);
      setMapping({
        rollNo: guess(names, (h) => h.includes("roll")),
        name: guess(
          names,
          (h) =>
            h.includes("name") && !h.includes("father") && !h.includes("mother")
        ),
        cgpi: guess(names, (h) => h.includes("cgp")),
      });
    } catch {
      toast.error("Couldn't read that file. Upload an .xlsx sheet.");
    }
  };

  const payload = (): ResidentImportRow[] => {
    const at = (key: keyof Mapping) => headers.indexOf(mapping[key]);
    return rows.map((r) => ({
      rollNo: String(r[at("rollNo")] ?? ""),
      name: String(r[at("name")] ?? ""),
      cgpi: r[at("cgpi")],
    }));
  };

  const check = async () => {
    setBusy("check");
    const res = await callAction(() => previewResidentImport(slug, payload()));
    setBusy(null);
    if (!res.ok) toast.error(res.error);
    else setPreview(res.data);
  };

  const commit = async () => {
    setBusy("import");
    const res = await callAction(() => importResidents(slug, payload()));
    setBusy(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setResult(res.data);
    router.refresh();
  };

  const counts = useMemo(() => {
    const c = { new: 0, update: 0, move: 0, problems: 0 };
    for (const row of preview ?? []) {
      if (row.status === "invalid" || row.status === "duplicate") c.problems++;
      else c[row.status]++;
    }
    return c;
  }, [preview]);

  const mapped = Boolean(mapping.rollNo && mapping.name && mapping.cgpi);
  const step = result ? 4 : preview ? 3 : fileName ? 2 : 1;
  const ready = counts.new + counts.update + counts.move;

  return (
    <section aria-label="Import residents" className="flex flex-col gap-6">
      <Stepper steps={STEPS} current={step} label="Import steps" />

      {step === 1 && (
        <FileDrop
          id={fileId}
          onFile={onFile}
          hint="First row is the header. It needs roll number, name and CGPI columns. Nothing is saved until you confirm."
        />
      )}

      {step === 2 && (
        <FieldSet>
          <FieldLegend>Match the columns</FieldLegend>
          <FieldDescription>
            <span className="font-medium text-foreground">{fileName}</span>,{" "}
            {rows.length} rows. Columns were matched by their names; check them.
          </FieldDescription>
          <div className="grid gap-x-6 gap-y-5 @2xl:grid-cols-3">
            {(
              [
                ["rollNo", "Roll number"],
                ["name", "Name"],
                ["cgpi", "CGPI"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key}>
                <FieldLabel htmlFor={`map-${key}`}>{label}</FieldLabel>
                <Select
                  value={mapping[key]}
                  onValueChange={(v) =>
                    setMapping((m) => ({ ...m, [key]: String(v ?? "") }))
                  }
                >
                  <SelectTrigger id={`map-${key}`} className="w-full">
                    <SelectValue
                      placeholder="Pick a column"
                      className="truncate text-left"
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {headers.filter(Boolean).map((h) => (
                      <SelectItem key={h} value={h}>
                        {h}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription className="truncate">
                  First value:{" "}
                  {mapping[key]
                    ? String(
                        rows[0]?.[headers.indexOf(mapping[key])] ?? "empty"
                      )
                    : "none"}
                </FieldDescription>
              </Field>
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={reset}>
              <RotateCcw aria-hidden="true" />
              Choose another file
            </Button>
            <Button
              variant="default"
              onClick={check}
              disabled={!mapped || busy !== null}
            >
              {busy === "check" && (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              )}
              Check rows
            </Button>
          </div>
        </FieldSet>
      )}

      {step === 3 && preview && (
        <div className="flex flex-col gap-4">
          <FigureStrip
            label="What the import will do"
            items={[
              { label: "New residents", value: counts.new },
              { label: "CGPI updates", value: counts.update },
              { label: "Moving from another hostel", value: counts.move },
              {
                label: "Problems, skipped",
                value: counts.problems,
                tone: counts.problems > 0 ? "text-destructive" : undefined,
              },
            ]}
          />
          {counts.move > 0 && (
            <Notice tone="warning" Icon={CircleAlert}>
              {counts.move} students are currently in another hostel and will be
              moved here.
            </Notice>
          )}
          <PreviewTable
            rows={problemsOnly ? preview.filter(isProblem) : preview}
            toolbar={
              counts.problems > 0 ? (
                <ToggleGroup
                  variant="segmented"
                  size="sm"
                  label="Rows to show"
                  value={problemsOnly ? "problems" : "all"}
                  onValueChange={(v) => v && setProblemsOnly(v === "problems")}
                >
                  <ToggleGroupItem value="all">All rows</ToggleGroupItem>
                  <ToggleGroupItem value="problems">
                    Problems only
                  </ToggleGroupItem>
                </ToggleGroup>
              ) : undefined
            }
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setPreview(null)}>
              <ArrowLeft aria-hidden="true" />
              Back to columns
            </Button>
            <Button
              variant="default"
              onClick={commit}
              disabled={busy !== null || ready === 0}
            >
              {busy === "import" && (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              )}
              Import {ready} rows
            </Button>
          </div>
        </div>
      )}

      {step === 4 && result && (
        <div className="flex flex-col gap-4">
          <Notice
            tone={result.failed.length > 0 ? "warning" : "success"}
            Icon={result.failed.length > 0 ? TriangleAlert : CircleCheck}
          >
            <span className="font-medium">
              Saved {result.written} residents
            </span>
            {result.failed.length > 0 &&
              `, ${result.failed.length} rows skipped`}
          </Notice>
          {result.failed.length > 0 && <PreviewTable rows={result.failed} />}
          <div className="flex justify-end">
            <Button variant="outline" onClick={reset}>
              Import another file
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function PreviewTable({
  rows,
  toolbar,
}: {
  rows: ResidentImportRowResult[];
  toolbar?: React.ReactNode;
}) {
  const shown = rows.slice(0, 200);
  return (
    <DataFrame label="Rows in the file" toolbar={toolbar}>
      <TableFrame
        caption="Rows in the file"
        variant="tile"
        className="max-h-96 overflow-y-auto"
      >
        <thead>
          <tr>
            <Th className="w-16">Row</Th>
            <Th>Roll number</Th>
            <Th>Name</Th>
            <Th>CGPI</Th>
            <Th>Result</Th>
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => {
            const problem = isProblem(row);
            return (
              <tr key={row.row} className="group/row">
                <Td className="tabular-nums text-muted-foreground">
                  {row.row}
                </Td>
                <Td className="font-mono">{row.rollNo || "empty"}</Td>
                <Td>{row.name || "empty"}</Td>
                <Td className="tabular-nums">{row.cgpi ?? "none"}</Td>
                <Td>
                  <Pill
                    Icon={problem ? CircleAlert : CircleCheck}
                    tone={problem ? "text-destructive" : "text-success"}
                  >
                    {STATUS_WORD[row.status]}
                  </Pill>
                  {row.message && (
                    <span className="mt-1 block text-caption text-muted-foreground">
                      {row.message}
                    </span>
                  )}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </TableFrame>
      {rows.length > shown.length && (
        <FrameFooter>
          Showing the first {shown.length} of {rows.length} rows.
        </FrameFooter>
      )}
    </DataFrame>
  );
}
