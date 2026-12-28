/** One queue message: a few roll numbers of one run of a task, in queue order. */
export type ScrapeMessage = {
  taskKey: string;
  runId: string;
  rollNos: string[];
};
