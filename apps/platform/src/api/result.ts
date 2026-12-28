import { isValidRollNumber } from "~/constants/common.result";
import { getStoredResult } from "~/lib/results/admin";
import type { ResultTypeWithId } from "~/lib/results/record";

const getResultByRollNo = async (
  rollNo: string
): Promise<{
  message: string;
  error: unknown;
  data: ResultTypeWithId | null;
  /** True when the lookup itself failed (e.g. the database is down), as opposed to no record. */
  failed?: boolean;
}> => {
  if (!isValidRollNumber(rollNo)) {
    return Promise.resolve({
      message: "Invalid roll number",
      error: "INVALID_ROLL_NUMBER",
      data: null,
    });
  }
  try {
    const resultData = await getStoredResult(rollNo);
    if (!resultData) {
      return Promise.resolve({
        message: "Result not found",
        error: "RESULT_NOT_FOUND",
        data: null,
      });
    }
    return Promise.resolve({
      data: resultData,
      message: "Result found",
      error: false,
    });
  } catch (err) {
    console.error("ERROR:[getResult]:", err);
    return Promise.resolve({
      message: "An error occurred",
      error: err,
      data: null,
      failed: true,
    });
  }
};

export { getResultByRollNo };
