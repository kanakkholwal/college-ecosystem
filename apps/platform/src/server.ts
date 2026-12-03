import {
  createStartHandler,
  defaultStreamHandler,
} from "@tanstack/react-start/server";
import { createServerEntry } from "@tanstack/react-start/server-entry";
import { rewriteForSubdomain } from "~/lib/subdomain";

const startHandler = createStartHandler(defaultStreamHandler);
const rewrittenEntry = createServerEntry({ fetch: startHandler });

/**
 * Subdomain hosts serve an internal path, so the router has to see that path
 * instead of the public one. A rewrite has to happen before routing, which is
 * why it lives in the server entry rather than in request middleware.
 *
 * Role checks for the restricted subdomains are left to the private-route
 * gate, which runs against the rewritten path.
 */
export default createServerEntry({
  fetch(request, opts) {
    const rewritten = rewriteForSubdomain(request);
    if (rewritten instanceof Response) return rewritten;
    return rewrittenEntry.fetch(rewritten, opts);
  },
});
