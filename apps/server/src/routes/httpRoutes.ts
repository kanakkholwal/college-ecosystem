import { type RequestHandler, Router } from "express";
import multer from "multer";
import { allotRoomsFromExcel } from "../controllers/http-allotment";
import {
  getDepartments,
  getDepartmentsList,
} from "../controllers/http-department";
import { getFunctionaryListByHostelHandler } from "../controllers/http-hostel";
import { getResultByRollNoFromSite } from "../controllers/http-result";
import { resultScrapingSSEHandler } from "../controllers/sse-scraping";
import { scrapeLimiter } from "../utils/rate-limit";

const router = Router();
// Buffered in memory, so cap the upload before it can exhaust the process.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

/** UTILS ENDPOINTS */

// Endpoint to get all the departments from the database
router.get("/departments", getDepartments);
router.get("/departments/list", getDepartmentsList);

// Endpoint to get all the functionaries from the site
router.get(
  "/hostels",
  getFunctionaryListByHostelHandler as unknown as RequestHandler
);
// Endpoint to allot rooms to new students
router.post(
  "/hostels/allotment/rooms-from-excel",
  upload.single("file"),
  allotRoomsFromExcel as unknown as RequestHandler
);
/** RESULT ENDPOINTS */
// Only scraping lives here; result CRUD and maintenance run in apps/platform.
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
