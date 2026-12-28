import { type RequestHandler, Router } from "express";
import { getResultByRollNoFromSite } from "../controllers/http-result";
import { resultScrapingSSEHandler } from "../controllers/sse-scraping";
import { scrapeLimiter } from "../utils/rate-limit";

const router = Router();

// Only result scraping lives here; everything else runs in apps/platform.
router.get(
  "/results/scrape-sse",
  scrapeLimiter,
  resultScrapingSSEHandler as unknown as RequestHandler
);
router.post(
  "/results/:rollNo/scrape",
  scrapeLimiter,
  getResultByRollNoFromSite
);

export default router;
