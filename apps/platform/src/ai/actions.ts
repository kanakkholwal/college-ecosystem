import type z from "zod";
import { generateJsonFromDocument } from "./api";
import { courseArraySchema, eventArraySchema } from "./schema";

type Parsed<T> = { error: string | null; message: string } & T;

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "An unexpected error occurred";

// Decision (architecture): plain functions, not server fns. Their only caller is the
// /api/parsing route, which already checks the admin role, and a server fn with no client
// reference is left out of the build manifest, so the call failed in production.
export async function generateEventsByDoc(
  files: (string | ArrayBuffer)[]
): Promise<Parsed<{ events: z.infer<typeof eventArraySchema> }>> {
  try {
    const response = await generateJsonFromDocument(files, "events");
    // generateJsonFromDocument reports failures instead of throwing.
    if (response.error)
      return { error: response.message, events: [], message: response.message };
    const events = eventArraySchema.parse(response.object);
    return {
      error: null,
      events,
      message: `${events.length} Events generated successfully`,
    };
  } catch (error) {
    return {
      error: errorText(error),
      events: [],
      message:
        "An error occurred while generating events from the document. Please try again later.",
    };
  }
}

export async function generateCoursesByDoc(
  files: (string | ArrayBuffer)[]
): Promise<Parsed<{ courses: z.infer<typeof courseArraySchema> }>> {
  try {
    const response = await generateJsonFromDocument(files, "courses");
    // generateJsonFromDocument reports failures instead of throwing.
    if (response.error)
      return {
        error: response.message,
        courses: [],
        message: response.message,
      };
    const courses = courseArraySchema.parse(response.object);
    return {
      error: null,
      courses,
      message: `${courses.length} Courses generated successfully`,
    };
  } catch (error) {
    return {
      error: errorText(error),
      courses: [],
      message:
        "An error occurred while generating courses from the document. Please try again later.",
    };
  }
}
