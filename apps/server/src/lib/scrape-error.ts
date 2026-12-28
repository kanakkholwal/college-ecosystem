/** Why a scrape found no result, with the status the API answers and the admin-facing message. */
export const SCRAPE_ERRORS = {
  COLLEGE_SITE_DOWN: {
    status: 503,
    message: "The college results site isn't responding. Try again later.",
  },
  RESULT_NOT_FOUND: {
    status: 404,
    message: "The college site has no result for this roll number.",
  },
  INVALID_ROLL: { status: 400, message: "That isn't a valid roll number." },
} as const;

export type ScrapeErrorCode = keyof typeof SCRAPE_ERRORS;

export class ScrapeError extends Error {
  constructor(
    readonly code: ScrapeErrorCode,
    /** Technical detail for logs only, such as the network error. */
    readonly detail?: string
  ) {
    super(SCRAPE_ERRORS[code].message);
    this.name = "ScrapeError";
  }
}
