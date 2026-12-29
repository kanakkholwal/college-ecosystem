import { formatDistanceToNowStrict } from "date-fns";

/** "3 hours ago", with the full IST date and time on hover. */
export function RelativeTime({ date }: { date: Date | string }) {
  const d = new Date(date);
  return (
    <time
      dateTime={d.toISOString()}
      title={d.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })}
    >
      {formatDistanceToNowStrict(d, { addSuffix: true })}
    </time>
  );
}
