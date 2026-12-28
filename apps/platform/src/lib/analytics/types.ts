export interface AnalyticsTotals {
  users: number;
  pageViews: number;
  sessions: number;
}

export interface AnalyticsPoint extends AnalyticsTotals {
  /** `YYYY-MM-DD` in the GA property's timezone. */
  date: string;
}

/** GA4 totals for whole days ending yesterday, against the same span before it. */
export interface SiteAnalytics {
  days: number;
  totals: AnalyticsTotals;
  previousTotals: AnalyticsTotals;
  series: AnalyticsPoint[];
  generatedAt: string;
}

/** Percent change, or null when there is no prior figure to compare against. */
export function percentChange(current: number, previous: number) {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}
