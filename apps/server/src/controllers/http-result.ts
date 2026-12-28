import type { Request, Response } from "express";
import { isValidRollNumber } from "../constants/departments";
import { scrapeResult } from "../lib/scrape";

// Result CRUD, ranks, bulk jobs, freshers and exports moved to apps/platform (src/lib/results).

// Helper: safe error body
const safeErrorBody = (msg = "Internal Server Error", err?: unknown) => ({
  message: msg,
  error: true,
  data: typeof err === "string" ? err : undefined,
});

// Endpoint to get result by rollNo scraped from the website
export const getResultByRollNoFromSite = async (
  req: Request,
  res: Response
) => {
  const rollNo = req.params.rollNo as string;
  if (!isValidRollNumber(rollNo)) {
    return res
      .status(400)
      .json({ message: "Invalid roll number", error: true, data: null });
  }
  try {
    const data = await scrapeResult(rollNo);
    return res.status(200).json(data);
  } catch (err) {
    console.error("getResultByRollNoFromSite error:", err);
    return res
      .status(500)
      .json(safeErrorBody("Failed to fetch result", (err as Error)?.message));
  }
};
