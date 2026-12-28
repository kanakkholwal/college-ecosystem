import { createServerFn } from "@tanstack/react-start";
import type { Session } from "~/auth";
import { getSessionOrThrow } from "~/auth/server";

/** Session for the dashboard shell; throws on lookup failure instead of reading as signed out. */
export const getModeratorShellFn = createServerFn({ method: "GET" }).handler(
  async () => (await getSessionOrThrow()) as Session | null
);
