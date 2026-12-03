import { useSession } from "~/lib/session";

/** The signed-in user, from the session query every dashboard section shares. */
export function useViewer() {
  return useSession()?.user ?? null;
}

/** Greeting for the campus clock (IST), whatever the server timezone is. */
export function greeting(name?: string | null, date = new Date()) {
  const istHour = new Date(date.getTime() + 330 * 60_000).getUTCHours();
  const part =
    istHour < 5
      ? "Good evening"
      : istHour < 12
        ? "Good morning"
        : istHour < 17
          ? "Good afternoon"
          : "Good evening";
  const first = name?.trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}
