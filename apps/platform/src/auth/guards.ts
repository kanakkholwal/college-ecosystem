import { getRequest } from "@tanstack/react-start/server";
import { cache } from "react";
import { auth } from "~/auth";
import { UserFacingError } from "~/lib/action-result";
import { isAdminLike } from "./roles";

// Mirrors app/[moderator]/(admin)/layout.tsx, which lets both roles in.
export { ADMIN_ROLES, isAdminLike } from "./roles";

/** The request's session, deduped per render; throws if the lookup itself fails. */
export const getCurrentSession = cache(async () =>
  auth.api.getSession({ headers: getRequest().headers })
);

export class UnauthorizedError extends UserFacingError {
  constructor(message = "You need an admin session to do this.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export async function assertAdmin() {
  const session = await getCurrentSession();
  if (!session || !isAdminLike(session.user)) {
    throw new UnauthorizedError();
  }
  return session;
}
