import { createServerFn } from "@tanstack/react-start";
import { assertAdmin } from "~/auth/guards";
import { type ActionResult, fail, ok } from "~/lib/action-result";
import { type FacultyType, refreshFacultyList } from "~/lib/faculty";
import { consumeRateLimit } from "~/lib/rate-limit";

// Each refresh scrapes every department page on the college site.
const REFRESH_LIMIT = { max: 5, windowSeconds: 60 * 60 };

export const refreshFacultyDirectoryFn = createServerFn({
  method: "POST",
}).handler(
  async (): Promise<
    ActionResult<{ faculties: Omit<FacultyType, "_id">[]; message: string }>
  > => {
    try {
      const session = await assertAdmin();
      const limit = await consumeRateLimit({
        key: `faculty-refresh:${session.user.id}`,
        ...REFRESH_LIMIT,
      });
      if (!limit.allowed) {
        return fail(
          `Too many refreshes, try again in ${limit.retryAfterSeconds}s.`
        );
      }
      const { list, failedDepartments, written } = await refreshFacultyList();
      if (!written) {
        return fail(
          "The college site returned no faculty; the stored list was kept",
          true
        );
      }
      return ok({
        faculties: list,
        message:
          failedDepartments.length > 0
            ? `Updated, but these department pages failed and kept their stored faculty: ${failedDepartments.join(", ")}`
            : "Success",
      });
    } catch (err) {
      console.error("refreshFacultyDirectory error:", err);
      return fail(
        err instanceof Error && err.name === "UnauthorizedError"
          ? err.message
          : "Couldn't refresh the faculty list"
      );
    }
  }
);
