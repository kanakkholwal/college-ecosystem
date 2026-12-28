import type { FilePart, ImagePart, ModelMessage } from "ai";
import { isPdfDataUrl } from "./pdf-tables";
import { courseArraySchema, eventArraySchema } from "./schema";

type DocumentFile = ImagePart | FilePart | string | ArrayBuffer;

// Uploads arrive as data URLs; PDFs must be file parts or the model reads them as images.
const toPart = (file: DocumentFile): ImagePart | FilePart => {
  if (typeof file === "string") {
    return isPdfDataUrl(file)
      ? { type: "file", data: new URL(file), mediaType: "application/pdf" }
      : { type: "image", image: new URL(file) };
  }
  if (file instanceof ArrayBuffer) return { type: "image", image: file };
  return file;
};

const documentMessages = (
  what: "events" | "courses",
  files: DocumentFile[]
): ModelMessage[] => [
  {
    role: "user",
    content: [
      { type: "text", text: `Extract ${what} from the provided document.` },
      ...files.map(toPart),
    ],
  },
];

/** Text-only prompt for tables tablextract already pulled out of a PDF. */
export const tableMessages = (
  what: string,
  tablesJson: string
): ModelMessage[] => [
  {
    role: "user",
    content: [
      {
        type: "text",
        text: `Extract ${what} from these tables, pulled from a PDF as JSON rows (keys are column headers, "section" is the row group):
${tablesJson}`,
      },
    ],
  },
];

export const PromptMaps: PromptMapsType = {
  documentToJson: {
    events: {
      system: `You are an advanced ocr AI that can extract events from a document.
            You will be provided with a document containing various events. Your task is to extract these events and return them in a structured format. Each event should include the title, description, links, time, end date, event type, and location if applicable. Ensure that the extracted events are accurate and well-formatted.`,
      schemaName: "events",
      schemaDescription: `Array of events extracted from the document, each event must follow the events schema.`,
      schema: eventArraySchema,
      mapPromptToMessage: (files) => documentMessages("events", files),
    },
    courses: {
      system: `You are an advanced ocr AI that can extract courses from a document.
            You will be provided with a document containing various courses. Your task is to extract these courses and return them in a structured format. Each course should include the course name, course code, description, credits, instructor, schedule, and location if applicable, along with it's chapters/units . Ensure that the extracted courses are accurate and well-formatted.`,
      schemaName: "courses",
      schemaDescription: `Array of courses extracted from the document, each course must follow the course schema.`,
      schema: courseArraySchema,
      mapPromptToMessage: (files) => documentMessages("courses", files),
    },
  },
} as const;
export type documentToJsonType = {
  system: string;
  schemaName: string;
  schemaDescription: string;
  schema: typeof eventArraySchema | typeof courseArraySchema;
  mapPromptToMessage: (files: DocumentFile[]) => ModelMessage[];
};
export type PromptMapsType = {
  documentToJson: Record<string, documentToJsonType>;
};
