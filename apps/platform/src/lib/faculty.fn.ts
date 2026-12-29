import { createServerFn } from "@tanstack/react-start";
import { assertAdmin } from "~/auth/guards";
import { type ActionResult, fail, ok } from "~/lib/action-result";
import { refreshFacultyList } from "~/lib/faculty";
import { consumeRateLimit } from "~/lib/rate-limit";

// Each refresh scrapes every department page on the college site.
const REFRESH_LIMIT = { max: 5, windowSeconds: 60 * 60 };

export const refreshFacultyDirectoryFn = createServerFn({
  method: "POST",
}).handler(
  async (): Promise<ActionResult<{ count: number; message: string }>> => {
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
        count: list.length,
        message:
          failedDepartments.length > 0
            ? `Updated ${list.length} faculty. These department pages failed and kept their stored list: ${failedDepartments.join(", ")}`
            : `Updated ${list.length} faculty from the college site`,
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
