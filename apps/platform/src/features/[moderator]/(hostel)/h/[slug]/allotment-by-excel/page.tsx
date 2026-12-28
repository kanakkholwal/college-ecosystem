"use client";

import {
  Circle,
  CircleCheck,
  FileSpreadsheet,
  LoaderCircle,
  Plus,
  Trash2,
} from "lucide-react";
import { useParams } from "~/lib/router";
import { useId, useMemo, useState } from "react";
import toast from "@/lib/toast";
import { readSheet as readXlsxFile } from "read-excel-file/browser";
import { HeaderBar } from "@/components/common/header-bar";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { downloadAllotmentAsExcelNative } from "./utils";

const GENDER_VALUES = [
  { value: "male", label: "Boys" },
  { value: "female", label: "Girls" },
];
const REQUIRED_FIELDS = [
  { key: "rollNo", label: "Roll number" },
  { key: "name", label: "Name" },
  { key: "gender", label: "Gender" },
  { key: "soe", label: "State of eligibility" },
] as const;
const OPTIONAL_FIELDS = [
  { key: "fatherName", label: "Father's name" },
  { key: "motherName", label: "Mother's name" },
  { key: "program", label: "Programme" },
] as const;

type RoomType = { id: number; capacity: number; count: number };

export default function AllotmentByExcelPage() {
  const { slug } = useParams<{ slug: string }>();
  const fileId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [sheetData, setSheetData] = useState<string[][]>([]);
  const [headerKeys, setHeaderKeys] = useState<string[]>([]);
  const [targetGender, setTargetGender] = useState("");
  const [soePriority, setSoePriority] = useState("");
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([
    { id: 1, capacity: 2, count: 0 },
  ]);
  const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({});

  const handleExcelUpload = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      const [headers, ...rows] = await readXlsxFile(picked);
      const validHeaders = headers.filter(
        (h) => typeof h === "string" && h.trim()
      ) as string[];
      const mapping: Record<string, string> = {};
      for (const header of validHeaders) {
        const lower = header.toLowerCase();
        if (lower.includes("roll")) mapping.rollNo ??= header;
        else if (
          lower.includes("name") &&
          !lower.includes("father") &&
          !lower.includes("mother")
        )
          mapping.name ??= header;
        else if (lower.includes("gender") || lower.includes("sex"))
          mapping.gender ??= header;
        else if (lower.includes("soe") || lower.includes("state"))
          mapping.soe ??= header;
      }
      setFile(picked);
      setHeaderKeys(validHeaders);
      setSheetData(rows as string[][]);
      setFieldMapping(mapping);
    } catch {
      toast.error("Couldn't read that file. Upload an .xlsx sheet.");
    }
  };

  const updateRoom = (id: number, field: "capacity" | "count", value: string) =>
    setRoomTypes((types) =>
      types.map((t) =>
        t.id === id ? { ...t, [field]: Math.max(0, Number(value) || 0) } : t
      )
    );

  const uniqueSoeValues = useMemo(() => {
    const col = headerKeys.indexOf(fieldMapping.soe ?? "");
    if (col === -1) return [];
    return Array.from(new Set(sheetData.map((row) => row[col]))).filter(
      Boolean
    );
  }, [fieldMapping, headerKeys, sheetData]);

  const totalCapacity = roomTypes.reduce((a, r) => a + r.capacity * r.count, 0);
  const missing = REQUIRED_FIELDS.filter((f) => !fieldMapping[f.key]);
  const checks = [
    {
      done: !!file,
      label: `Student list uploaded${file ? ` (${sheetData.length} rows)` : ""}`,
    },
    { done: !!file && missing.length === 0, label: "Required columns matched" },
    { done: !!targetGender, label: "Hostel gender chosen" },
    { done: totalCapacity > 0, label: `Rooms defined (${totalCapacity} beds)` },
  ];
  const ready = checks.every((c) => c.done);

  const handleSubmit = async () => {
    if (!file || !ready) return;
    const apiMapping: Record<string, string> = {};
    for (const [role, header] of Object.entries(fieldMapping)) {
      if (header) apiMapping[header] = role;
    }
    const roomDistribution: Record<string, number> = {};
    for (const r of roomTypes) {
      if (r.count > 0 && r.capacity > 0) {
        roomDistribution[String(r.capacity)] =
          (roomDistribution[String(r.capacity)] ?? 0) + r.count;
      }
    }

    const formData = new FormData();
    formData.append("fieldMapping", JSON.stringify(apiMapping));
    formData.append("file", file);
    formData.append("roomDistribution", JSON.stringify(roomDistribution));
    formData.append("genderKey", fieldMapping.gender);
    formData.append("gender", targetGender);
    formData.append("soeKey", fieldMapping.soe);
    if (soePriority) formData.append("soePriority", soePriority);
    formData.append(
      "extraFields",
      JSON.stringify([fieldMapping.gender, fieldMapping.soe])
    );

    setLoading(true);
    try {
      const res = await fetch(
        `/api/hostel/allotment/rooms-from-excel?slug=${encodeURIComponent(slug)}`,
        { method: "POST", body: formData }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new Error(
          body?.message ||
            `The allotment server returned an error (HTTP ${res.status})`
        );
      }
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        allocation: {
          capacity: number;
          students: Record<string, string>[];
        }[];
      };
      if (!data.success) throw new Error(data.message || "Allotment failed");
      await downloadAllotmentAsExcelNative(data.allocation, targetGender, []);
      toast.success("Allotment done. The sheet is downloading.");
    } catch (error) {
      // fetch rejects with a TypeError only when the server can't be reached at all.
      toast.error(
        error instanceof TypeError
          ? "Couldn't reach the allotment server. It may be down; try again in a minute."
          : error instanceof Error
            ? error.message
            : "Allotment failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="@container flex flex-col gap-6">
      <HeaderBar
        Icon={FileSpreadsheet}
        titleNode="Allot rooms from a sheet"
        descriptionNode="Upload a fresher list, describe the rooms, and download a room-wise allotment grouped by state."
      />

      <div className="grid grid-cols-1 items-start gap-10 @4xl:grid-cols-3">
        <div className="flex flex-col gap-8 @4xl:col-span-2">
          <FieldSet>
            <FieldLegend>1. Student list</FieldLegend>
            <FieldDescription>
              An .xlsx sheet with one row per student and a header row.
            </FieldDescription>
            {!file ? (
              <label
                htmlFor={fileId}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl bg-card px-4 py-10 text-center transition-colors duration-150 hover:bg-muted has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <span className="flex size-10 items-center justify-center rounded-lg bg-background text-muted-foreground shadow-(--surface-shadow) dark:bg-popover">
                  <FileSpreadsheet className="size-5" aria-hidden="true" />
                </span>
                <span className="text-body font-medium text-foreground">
                  Choose an .xlsx file
                </span>
                <input
                  id={fileId}
                  type="file"
                  accept=".xlsx"
                  className="sr-only"
                  onChange={(e) => handleExcelUpload(e.target.files?.[0])}
                />
              </label>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3 pl-4">
                <div className="min-w-0">
                  <p className="truncate text-body font-medium text-foreground">
                    {file.name}
                  </p>
                  <p className="text-caption text-muted-foreground">
                    {sheetData.length} rows
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setFile(null)}>
                  Remove
                </Button>
              </div>
            )}
          </FieldSet>

          {file && (
            <>
              <FieldSeparator />
              <FieldSet>
                <FieldLegend>2. Match columns</FieldLegend>
                <FieldDescription>
                  Pick the sheet column that holds each detail.
                </FieldDescription>
                <div className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
                  {[...REQUIRED_FIELDS, ...OPTIONAL_FIELDS].map((field) => {
                    const required = REQUIRED_FIELDS.some(
                      (f) => f.key === field.key
                    );
                    return (
                      <Field key={field.key}>
                        <FieldLabel htmlFor={`field-${field.key}`}>
                          {field.label}
                          <span className="font-normal text-muted-foreground">
                            {required ? "(required)" : "(optional)"}
                          </span>
                        </FieldLabel>
                        <Select
                          value={fieldMapping[field.key] || ""}
                          onValueChange={(val) =>
                            setFieldMapping((prev) => ({
                              ...prev,
                              [field.key]: val,
                            }))
                          }
                        >
                          <SelectTrigger id={`field-${field.key}`}>
                            <SelectValue
                              placeholder="Pick a column"
                              className="truncate text-left"
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {headerKeys.map((h) => (
                              <SelectItem key={h} value={h}>
                                {h}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                    );
                  })}
                </div>
              </FieldSet>
            </>
          )}

          <FieldSeparator />

          <FieldSet>
            <FieldLegend>3. Rooms available</FieldLegend>
            <FieldDescription>
              How many rooms of each size this batch can fill.
            </FieldDescription>
            <FieldGroup className="gap-4">
              {roomTypes.map((room) => (
                <div key={room.id} className="flex items-end gap-3">
                  <Field className="flex-1">
                    <FieldLabel htmlFor={`cap-${room.id}`}>
                      Beds per room
                    </FieldLabel>
                    <Input
                      id={`cap-${room.id}`}
                      type="number"
                      min={1}
                      max={7}
                      placeholder="2"
                      value={room.capacity}
                      onChange={(e) =>
                        updateRoom(room.id, "capacity", e.target.value)
                      }
                    />
                  </Field>
                  <Field className="flex-1">
                    <FieldLabel htmlFor={`count-${room.id}`}>
                      Number of rooms
                    </FieldLabel>
                    <Input
                      id={`count-${room.id}`}
                      type="number"
                      min={0}
                      placeholder="40"
                      value={room.count}
                      onChange={(e) =>
                        updateRoom(room.id, "count", e.target.value)
                      }
                    />
                  </Field>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove this room size"
                    disabled={roomTypes.length === 1}
                    onClick={() =>
                      setRoomTypes((types) =>
                        types.filter((t) => t.id !== room.id)
                      )
                    }
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              ))}
              <Button
                variant="secondary"
                className="w-fit"
                onClick={() =>
                  setRoomTypes((types) => [
                    ...types,
                    { id: Date.now(), capacity: 2, count: 0 },
                  ])
                }
              >
                <Plus aria-hidden="true" /> Add a room size
              </Button>
            </FieldGroup>
          </FieldSet>

          <FieldSeparator />

          <FieldSet>
            <FieldLegend>4. Batch settings</FieldLegend>
            <div className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="target-gender">Hostel gender</FieldLabel>
                <Select
                  value={targetGender}
                  onValueChange={setTargetGender}
                  items={GENDER_VALUES}
                >
                  <SelectTrigger id="target-gender">
                    <SelectValue
                      placeholder="Boys or girls"
                      className="truncate text-left"
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {GENDER_VALUES.map((g) => (
                      <SelectItem key={g.value} value={g.value}>
                        {g.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>
                  Only rows with this gender are allotted.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="soe-priority">
                  Home state to group first
                </FieldLabel>
                <Select
                  value={soePriority}
                  onValueChange={setSoePriority}
                  disabled={!fieldMapping.soe}
                >
                  <SelectTrigger id="soe-priority">
                    <SelectValue
                      placeholder={
                        fieldMapping.soe
                          ? "Himachal Pradesh"
                          : "Match the state column first"
                      }
                      className="truncate text-left"
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {uniqueSoeValues.map((v) => (
                      <SelectItem key={v} value={v}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>Optional.</FieldDescription>
              </Field>
            </div>
          </FieldSet>
        </div>

        <aside
          aria-labelledby="ready-heading"
          className="flex flex-col gap-4 rounded-2xl bg-card p-5 @4xl:sticky @4xl:top-4"
        >
          <h2
            id="ready-heading"
            className="text-body-lg font-medium text-foreground"
          >
            Before you run
          </h2>
          <ul className="flex flex-col gap-2 text-body">
            {checks.map((c) => (
              <li
                key={c.label}
                className={cn(
                  "flex items-center gap-2",
                  c.done ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {c.done ? (
                  <CircleCheck
                    className="size-4 text-success"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle className="size-4" aria-hidden="true" />
                )}
                <span>
                  {c.label}
                  <span className="sr-only">
                    {c.done ? ", done" : ", to do"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {file && missing.length > 0 && (
            <p className="text-caption text-muted-foreground">
              Still to match: {missing.map((m) => m.label).join(", ")}
            </p>
          )}
          <Button
            variant="default"
            onClick={handleSubmit}
            disabled={loading || !ready}
          >
            {loading && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            {loading ? "Allotting" : "Run allotment"}
          </Button>
        </aside>
      </div>
    </div>
  );
}
