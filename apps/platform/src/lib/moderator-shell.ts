import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import { SIDEBAR_COOKIE_NAME } from "@/components/ui/sidebar";
import type { Session } from "~/auth";
import { getSessionOrThrow } from "~/auth/server";

/** Session plus the sidebar cookie, read together so the dashboard shell costs one round trip. */
export const getModeratorShellFn = createServerFn({ method: "GET" }).handler(
  async () => ({
    session: (await getSessionOrThrow()) as Session | null,
    sidebarOpen: getCookie(SIDEBAR_COOKIE_NAME) !== "false",
  })
);
