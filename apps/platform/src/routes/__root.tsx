/// <reference types="vite/client" />
import "@fontsource-variable/google-sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/source-code-pro";
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import appCss from "~/styles/global.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "College Ecosystem" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  errorComponent: RootError,
  notFoundComponent: RootNotFound,
  component: RootComponent,
  shellComponent: RootDocument,
});

function RootComponent() {
  return <Outlet />;
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen w-full antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootError({ error }: ErrorComponentProps) {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="max-w-md space-y-3 text-center">
        <h1 className="text-2xl font-semibold">Something went wrong</h1>
        <p className="text-muted-foreground">
          {error instanceof Error ? error.message : String(error)}
        </p>
        <Link to="/" className="text-primary underline">
          Go home
        </Link>
      </div>
    </main>
  );
}

function RootNotFound() {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="max-w-md space-y-3 text-center">
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <Link to="/" className="text-primary underline">
          Go home
        </Link>
      </div>
    </main>
  );
}
