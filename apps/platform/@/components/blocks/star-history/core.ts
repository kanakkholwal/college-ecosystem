/** Cumulative stars at the end of `date` (`YYYY-MM-DD`, UTC), one row per day that gained any. */
export interface StarDatum {
  date: string;
  stars: number;
}

export interface StarHistoryData {
  /** `owner/name` of the repository. */
  repo: string;
  /** Oldest first. */
  data: StarDatum[];
}

const DAY = 86_400_000;

export const dayTime = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** Stars gained in the last `days` days, counted from the end of today (UTC). */
export function recentGain(data: StarDatum[], days = 30, now = Date.now()) {
  const last = data.at(-1)?.stars ?? 0;
  const cutoff = now - days * DAY;
  let before = 0;
  for (const row of data) {
    if (dayTime(row.date) >= cutoff) break;
    before = row.stars;
  }
  return last - before;
}

/** Dates are UTC midnights, so format in UTC or the day shifts west of Greenwich. */
export function formatDay(
  time: number,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  }
) {
  return new Intl.DateTimeFormat("en-IN", {
    ...options,
    timeZone: "UTC",
  }).format(time);
}
