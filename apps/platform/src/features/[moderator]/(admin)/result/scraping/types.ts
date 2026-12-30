/** Statuses in scrape_tasks; `in_progress` only appears on legacy create-batch tasks. */
export const TASK_STATUS = {
  SCRAPING: "scraping",
  COMPLETED: "completed",
  FAILED: "failed",
  CANCELLED: "cancelled",
  IN_PROGRESS: "in_progress",
} as const;

export const LIST_TYPE = {
  ALL: "all",
  BACKLOG: "has_backlog",
  NEW_SEMESTER: "new_semester",
  DUAL_DEGREE: "dual_degree",
  NEW_BATCH: "new_batch",
  FULL_RESET: "full_reset",
  FRESHERS: "freshers",
} as const;

export type ListType = (typeof LIST_TYPE)[keyof typeof LIST_TYPE];
export type TaskStatus = (typeof TASK_STATUS)[keyof typeof TASK_STATUS];

/** Offered when starting a task. `full_reset` is left out: the server builds the same queue as `all`. */
export const LIST_OPTIONS: {
  value: ListType;
  label: string;
  description: string;
}[] = [
  {
    value: LIST_TYPE.BACKLOG,
    label: "Has a failed course",
    description:
      "Records with any course graded 0, oldest first. Use after supplementary results.",
  },
  {
    value: LIST_TYPE.NEW_SEMESTER,
    label: "New semester results",
    description:
      "Students still within their programme (B.Tech 4 years, B.Arch and Dual Degree 5). Skips graduates and dropouts. Run after each semester's results.",
  },
  {
    value: LIST_TYPE.FRESHERS,
    label: "Freshers",
    description:
      "Newest batch with at most one semester stored. Use after first-semester results.",
  },
  {
    value: LIST_TYPE.DUAL_DEGREE,
    label: "Dual Degree, past year 3",
    description: "Dual Degree records with more than 6 semesters.",
  },
  {
    value: LIST_TYPE.NEW_BATCH,
    label: "Next batch (guessed)",
    description:
      "Roll numbers generated from the newest batch's ranges, one year on. Many may not exist yet.",
  },
  {
    value: LIST_TYPE.ALL,
    label: "Every record",
    description:
      "Re-scrapes the whole database. Slowest; hits the college site once per record.",
  },
];

export const LIST_LABELS: Record<string, string> = {
  ...Object.fromEntries(LIST_OPTIONS.map((o) => [o.value, o.label])),
  [LIST_TYPE.FULL_RESET]: "Full reset",
  previous_batch: "Create batch",
};

export type TaskFailure = { roll_no: string; reason: string };

/** Dates arrive as ISO strings over JSON. */
export type TaskData = {
  _id: string;
  taskId: string;
  list_type: ListType | string;
  status: TaskStatus | string;
  processable: number;
  processed: number;
  failed: number;
  success: number;
  data: TaskFailure[];
  startTime: string | number;
  endTime: string | number | null;
  /** Still `scraping` but no queue message has run for a while; resume re-sends its queue. */
  stalled?: boolean;
  successfulRollNos: string[];
  failedRollNos: string[];
  queue: string[];
};
