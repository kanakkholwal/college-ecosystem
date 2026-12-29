/** One OS notification the watcher may show; `id` doubles as the notification tag. */
export type AlertItem = {
  id: string;
  title: string;
  body: string;
  url: string;
  at: string;
};

const DAY = 86_400_000;

/** Feeds never look back more than a day, so a long-closed laptop doesn't fire a backlog. */
export function clampSince(since: string): Date {
  const at = new Date(since).getTime();
  const now = Date.now();
  if (Number.isNaN(at) || at > now) return new Date(now);
  return new Date(Math.max(at, now - DAY));
}
