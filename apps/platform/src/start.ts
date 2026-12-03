import { createSerializationAdapter } from "@tanstack/react-router";
import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";
import { auth, type Session } from "~/auth";
import { IN_CHARGES_EMAILS } from "~/constants/hostel_n_outpass";
import {
  checkAuthorization,
  dashboardRoutes,
  isHostelRoute,
  isRouteAllowed,
  PRIVATE_ROUTES,
  SIGN_IN_PATH,
  UN_PROTECTED_API_ROUTES,
} from "~/middleware.setting";

type ResolvedSession = { session: Session | null; unresolved: boolean };

/**
 * A signed-out visitor and a failed lookup must not look the same: the first
 * is sent to sign-in, the second is left alone so the error boundary can
 * offer a retry.
 */
async function resolveSession(request: Request): Promise<ResolvedSession> {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    return { session: session as Session | null, unresolved: false };
  } catch (error) {
    console.error("[start] session lookup failed", error);
    return { session: null, unresolved: true };
  }
}

/** The app has always served `/path/` URLs, so `/path` has to redirect. */
function needsTrailingSlash(pathname: string): boolean {
  if (pathname === "/" || pathname.endsWith("/")) return false;
  if (pathname.startsWith("/api/")) return false;
  // Anything with a file extension is an asset, not a page.
  return !/\.[a-z0-9]+$/i.test(pathname);
}

const guard = createMiddleware().server(async ({ next, request }) => {
  const url = new URL(request.url);
  const pathname = url.pathname;

  if (needsTrailingSlash(pathname)) {
    const target = new URL(request.url);
    target.pathname = `${pathname}/`;
    return Response.redirect(target, 308);
  }

  if (pathname === "/api/auth/error") {
    const { session } = await resolveSession(request);
    if (session) {
      const error = url.searchParams.get("error");
      const target = new URL(request.url);
      if (error === "please_restart_the_process") {
        target.pathname = "/";
        target.search = "";
      } else {
        target.pathname = SIGN_IN_PATH;
      }
      return Response.redirect(target);
    }
  }

  // Matches the old Next matcher: API routes and server functions check access themselves.
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_serverFn/") ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|txt|json|xml|js|css|webmanifest)$/i.test(
      pathname
    )
  ) {
    return next();
  }

  const isPrivateRoute = PRIVATE_ROUTES.some((route) =>
    isRouteAllowed(pathname, route.pattern)
  );

  const { session, unresolved } = await resolveSession(request);

  if (isPrivateRoute) {
    const isUnprotectedApi = UN_PROTECTED_API_ROUTES.some((route) =>
      new RegExp(route.replace(/\*/g, ".*")).test(pathname)
    );

    if (session && !isUnprotectedApi) {
      const protectedPaths = dashboardRoutes.map((role) => `/${role}`);
      const matchedRole = protectedPaths
        .find((path) => pathname.startsWith(path))
        ?.slice(1) as (typeof dashboardRoutes)[number];

      if (matchedRole) {
        const authCheck = checkAuthorization(matchedRole, session);
        if (!authCheck.authorized) {
          if (request.method === "GET") {
            const target = new URL(request.url);
            target.pathname = "/unauthorized";
            target.search = `?target=${encodeURIComponent(pathname)}`;
            return Response.redirect(target);
          }
          return Response.json(
            {
              status: "error",
              message: "You are not authorized to perform this action",
              data: null,
            },
            {
              status: 403,
              headers: {
                "Un-Authorized-Redirect": "true",
                "Un-Authorized-Redirect-Path": SIGN_IN_PATH,
                "Un-Authorized-Redirect-Next": request.url,
                "Un-Authorized-Redirect-Method": request.method,
                "Un-Authorized-Redirect-max-tries": "5",
                "Un-Authorized-Redirect-tries": "1",
                "Content-Type": "application/json",
              },
            }
          );
        }
        if (authCheck.redirect?.destination) {
          const target = new URL(request.url);
          target.pathname = authCheck.redirect.destination;
          return Response.redirect(target);
        }
        // /dashboard lands on the user's first role.
        if (pathname.startsWith("/dashboard")) {
          const target = new URL(request.url);
          target.pathname = pathname.replace(
            "/dashboard",
            session.user.other_roles[0]
          );
          return Response.redirect(target);
        }
        const hostelRoute = isHostelRoute(pathname);
        const hostelSlug = url.searchParams.get("hostel_slug");
        if (hostelRoute.isHostelRoute && session.user.hostelId && hostelSlug) {
          const hostel = IN_CHARGES_EMAILS.find((h) => h.slug === hostelSlug);
          if (hostel) {
            const target = new URL(request.url);
            target.pathname = `/${matchedRole}/hostels/${hostel.slug}/${hostelRoute.route}`;
            return Response.redirect(target);
          }
        }
      }
      return next();
    }

    if (unresolved) {
      return next();
    }

    const target = new URL(request.url);
    target.pathname = SIGN_IN_PATH;
    target.search = `?next=${encodeURIComponent(pathname + url.search)}`;
    return Response.redirect(target);
  }

  if (session && pathname === SIGN_IN_PATH) {
    const target = new URL(request.url);
    target.pathname = "/";
    target.search = url.search;
    return Response.redirect(target);
  }

  // Sends the visitor back to where they were headed before sign-in.
  const nextTargetRoute = url.searchParams.get("next");
  if (nextTargetRoute) {
    const targetUrl = decodeURIComponent(nextTargetRoute);
    const nextRedirect = url.searchParams.get("redirect");
    if (targetUrl && nextRedirect !== "false" && session) {
      // Resolve against the host being browsed, not appConfig.url: the app is
      // served from several domains and `next` is attacker-controllable.
      const targetUrlObj = new URL(targetUrl, url.origin);
      if (targetUrlObj.origin === url.origin) {
        return Response.redirect(targetUrlObj);
      }
    }
  }

  return next();
});

// Server functions are same-origin RPC; reject cross-site calls to them.
const csrf = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

type ObjectIdLike = { _bsontype: "ObjectId"; toHexString(): string };

/**
 * Lean Mongo docs carry bson ObjectIds, which seroval cannot encode. They
 * arrive on the client as hex strings, which is what `.toString()` gave the
 * Next pages, so `String(doc._id)` call sites keep working.
 */
const objectIdAdapter = createSerializationAdapter<ObjectIdLike, string>({
  key: "bson-object-id",
  test: (value): value is ObjectIdLike =>
    typeof value === "object" &&
    value !== null &&
    (value as { _bsontype?: unknown })._bsontype === "ObjectId",
  toSerializable: (value) => value.toHexString(),
  // Typed as the input so callers keep their ObjectId types; at runtime it is the hex string.
  fromSerializable: (value) => value as unknown as ObjectIdLike,
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrf, guard],
  serializationAdapters: [objectIdAdapter],
}));
