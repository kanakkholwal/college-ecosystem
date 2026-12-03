import { ROLES_ENUMS } from "~/constants";
import { appConfig } from "~/project.config";

export const SUBDOMAIN_TO_PATH_REWRITES_Map = new Map<string, string>([
  ["resources", "resources"],
  ["community", "community"],
  ["auth", "auth"],
]);

const POSSIBLE_SUB_ALIAS = ["dev", "platform", "auth", "staging"];

export const auth_SUBDOMAIN_TO_PATH_REWRITES_Map = new Map<
  string,
  {
    path: string;
    roles: string[];
  }
>([
  [
    "guard",
    {
      path: "guard",
      roles: [ROLES_ENUMS.GUARD, ROLES_ENUMS.ADMIN],
    },
  ],
  [
    "admin",
    {
      path: "admin",
      roles: [ROLES_ENUMS.ADMIN],
    },
  ],
  ...POSSIBLE_SUB_ALIAS.map(
    (path) =>
      [
        path,
        {
          path: "",
          roles: [],
        },
      ] as [string, { path: string; roles: string[] }]
  ),
]);

/** The subdomain of the request host, or null when the request is on the apex. */
export function extractSubdomain(request: Request): string | null {
  const url = request.url;
  const host = request.headers.get("host") || "";
  const hostname = host.split(":")[0];

  // Local development environment
  if (url.includes("localhost") || url.includes("127.0.0.1")) {
    const fullUrlMatch = url.match(/http:\/\/([^.]+)\.localhost/);
    if (fullUrlMatch?.[1]) {
      return fullUrlMatch[1];
    }

    if (hostname.includes(".localhost")) {
      return hostname.split(".")[0];
    }

    return null;
  }

  // Production environment
  const rootDomainFormatted = appConfig.appDomain.split(":")[0];

  // Handle preview deployment URLs (tenant---branch-name.vercel.app)
  if (hostname.includes("---") && hostname.endsWith(".vercel.app")) {
    const parts = hostname.split("---");
    return parts.length > 0 ? parts[0] : null;
  }

  const isSubdomain =
    hostname !== rootDomainFormatted &&
    hostname !== `www.${rootDomainFormatted}` &&
    hostname.endsWith(`.${rootDomainFormatted}`) &&
    !appConfig.otherAppDomains.some((domain) => hostname.endsWith(domain));

  return isSubdomain ? hostname.replace(`.${rootDomainFormatted}`, "") : null;
}

/**
 * Subdomain hosts serve an internal path, so the router has to see that path
 * instead of the public one. A rewrite has to happen before routing, which is
 * why it lives in the server entry rather than in request middleware.
 *
 * Role checks for the restricted subdomains are left to the private-route
 * gate, which runs against the rewritten path.
 */
export function rewriteForSubdomain(request: Request): Request | Response {
  const subdomain = extractSubdomain(request);
  if (!subdomain) return request;

  const url = new URL(request.url);

  const restricted = auth_SUBDOMAIN_TO_PATH_REWRITES_Map.get(subdomain);
  if (restricted) {
    url.pathname = `/${restricted.path}${url.pathname}`;
    return new Request(url, request);
  }

  const subDomainPath = SUBDOMAIN_TO_PATH_REWRITES_Map.get(subdomain);
  if (!subDomainPath) return request;

  // The admin area is not served from the content subdomains.
  if (url.pathname.startsWith("/admin")) {
    const target = new URL(request.url);
    target.pathname = "/";
    return Response.redirect(target);
  }

  url.pathname = `/${subDomainPath}${url.pathname}`;
  return new Request(url, request);
}
