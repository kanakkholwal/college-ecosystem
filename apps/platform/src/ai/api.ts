import { google } from "@ai-sdk/google";
import { generateObject, type ModelMessage, NoObjectGeneratedError } from "ai";
import { pdfTablesAsJson } from "./pdf-tables";
import { PromptMaps, type PromptMapsType, tableMessages } from "./prompts";

export const safetySettings = [
  { category: "HARM_CATEGORY_UNSPECIFIED", threshold: "BLOCK_LOW_AND_ABOVE" },
];

// export const model = deepseek("deepseek-chat");
export const model = google("gemini-2.5-flash-lite");

export const modelId = "gemini-2.5-flash-lite";

export async function generateJsonFromDocument(
  files: (string | ArrayBuffer)[],
  schemaName: keyof PromptMapsType["documentToJson"]
) {
  // Decision (architecture): academic calendars are tables, so text PDFs go through
  // tablextract and only the table JSON reaches the model. Syllabi stay on vision: their
  // unit topics are prose that a table pass would drop.
  const tablesJson =
    schemaName === "events" ? await pdfTablesAsJson(files) : null;
  const prompt: Array<ModelMessage> = tablesJson
    ? tableMessages(schemaName, tablesJson)
    : PromptMaps.documentToJson[schemaName].mapPromptToMessage(files);
  const {
    system,
    schemaName: sName,
    schemaDescription,
    schema,
  } = PromptMaps.documentToJson[schemaName];
  try {
    const response = await generateObject({
      model: model,
      schema,
      schemaName: sName,
      schemaDescription,
      system,
      messages: prompt,
    });
    return Promise.resolve({
      error: null,
      object: response.object,
      message: response.object.length + " objects generated successfully",
    });
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error)) {
      return Promise.resolve({
        error: JSON.parse(JSON.stringify(error)),
        object: [],
        message:
          error.text ||
          "No objects were generated from the document. Please ensure the document contains clear and structured information.",
      });
    }

    // Handle other types of errors
    console.error(
      "An error occurred while generating objects from the document:",
      error
    );
    return Promise.resolve({
      error:
        error instanceof Error
          ? error.message
          : new Error("An unexpected error occurred"),
      object: [],
      message:
        "An error occurred while generating objects from the document. Please try again later.",
    });
  }
}
