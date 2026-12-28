export type Bindings = {
  DATABASE_URL: string;
  SERVER_IDENTITY: string;
  ROLLS_PER_MESSAGE?: string;
  SCRAPE_QUEUE: Queue<ScrapeMessage>;
};

/** One queue message: a few roll numbers of one run of a task, in queue order. */
export type ScrapeMessage = {
  taskKey: string;
  runId: string;
  rollNos: string[];
};
