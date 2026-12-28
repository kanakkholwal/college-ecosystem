import {
  Link as TanStackLink,
  redirect,
  useLocation,
  useNavigate,
  useParams as useTanStackParams,
  useRouter as useTanStackRouter,
  type AnyRouter,
  type LinkComponentProps,
} from "@tanstack/react-router";
import { useMemo } from "react";

/**
 * TanStack types `to` against the generated route tree, so a plain path string
 * has to be cast. The cast lives here and nowhere else; once every app route
 * is in the tree the call sites can use `to` directly.
 */
type RoutePath = LinkComponentProps<"a">["to"];

export type LinkProps = Omit<
  LinkComponentProps<"a">,
  "to" | "params" | "search" | "preload" | "resetScroll" | "prefetch" | "scroll"
> & {
  href: string;
  replace?: boolean;
  scroll?: boolean;
  prefetch?: boolean;
};

export function Link({ href, replace, scroll, prefetch, ...rest }: LinkProps) {
  // TanStack's `to` has no fragment; "/#stats" goes in as `hash` so the router scrolls to it.
  const hashAt = typeof href === "string" ? href.indexOf("#") : -1;
  const to = hashAt === -1 ? href : href.slice(0, hashAt) || "/";
  const hash = hashAt === -1 ? undefined : href.slice(hashAt + 1);
  return (
    <TanStackLink
      // `href` carries its own path params and query string.
      {...({} as { params: never; search: never })}
      to={to as never}
      hash={hash}
      replace={replace}
      resetScroll={scroll}
      preload={prefetch === undefined ? undefined : prefetch ? "intent" : false}
      {...rest}
    />
  );
}

export function usePathname(): string {
  return useLocation().pathname;
}

export function useSearchParams(): URLSearchParams {
  const { searchStr } = useLocation();
  return useMemo(() => new URLSearchParams(searchStr), [searchStr]);
}

export function useParams<
  T extends Record<string, string> = Record<string, string>,
>(): T {
  return useTanStackParams<AnyRouter, undefined, false>({ strict: false }) as T;
}

export type NavigateOptions = { scroll?: boolean };

export type AppRouter = {
  push: (to: string, options?: NavigateOptions) => void;
  replace: (to: string, options?: NavigateOptions) => void;
  back: () => void;
  forward: () => void;
  refresh: () => void;
  prefetch: (to: string) => void;
};

export function useRouter(): AppRouter {
  const router = useTanStackRouter();
  const navigate = useNavigate();
  return useMemo(
    () => ({
      push: (to, options) => {
        void navigate({ to: to as RoutePath, resetScroll: options?.scroll });
      },
      replace: (to, options) => {
        void navigate({
          to: to as RoutePath,
          replace: true,
          resetScroll: options?.scroll,
        });
      },
      back: () => router.history.back(),
      forward: () => router.history.forward(),
      refresh: () => {
        void router.invalidate();
      },
      prefetch: (to) => {
        void router.preloadRoute({ to: to as RoutePath });
      },
    }),
    [navigate, router]
  );
}

/** `redirect()` for a ready-made URL; TanStack types `to` against the route tree. */
export function redirectTo(href: string) {
  return redirect({ href } as Parameters<typeof redirect>[0]);
}
