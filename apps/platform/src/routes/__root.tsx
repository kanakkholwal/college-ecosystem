/// <reference types="vite/client" />
import "@fontsource-variable/google-sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/source-code-pro";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { FeedbackHost } from "@/components/common/feedback/feedback-host";
import { ApplicationSvgLogo } from "@/components/logo";
import { ErrorState } from "@/components/site/error-state";
import { RailFrame, RailRow } from "@/components/site/rail";
import { ThirdPartyScripts } from "~/lib/analytics";
import { appConfig, orgConfig } from "~/project.config";
import { Provider } from "~/provider";
import appCss from "~/styles/global.css?url";
import loadingCss from "~/styles/loading.css?url";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: `${appConfig.name} | ${orgConfig.name}` },
        { name: "description", content: appConfig.description },
        { name: "application-name", content: appConfig.name },
        { name: "keywords", content: appConfig.keywords },
        { name: "creator", content: appConfig.creator },
        { name: "robots", content: "index, follow, nocache" },
        {
          name: "googlebot",
          content:
            "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
        },
        { name: "category", content: appConfig.seo.category },
        { name: "publisher", content: appConfig.seo.publisher },
        { name: "geo.position", content: appConfig.seo.geo.position },
        { name: "geo.placename", content: appConfig.seo.geo.placename },
        { name: "geo.region", content: appConfig.seo.geo.region },
        { name: "og:locale:alternate", content: "hi_IN" },
        {
          name: "google-adsense-account",
          content: appConfig.verifications.google_adsense,
        },
        {
          name: "apple-mobile-web-app-title",
          content: appConfig.shortName,
        },
        { property: "og:type", content: "website" },
        { property: "og:locale", content: appConfig.seo.locale },
        { property: "og:url", content: appConfig.url },
        {
          property: "og:title",
          content: `${appConfig.name} | ${orgConfig.name}`,
        },
        { property: "og:description", content: appConfig.description },
        { property: "og:site_name", content: appConfig.name },
        {
          property: "og:image",
          content: new URL("/social/og-image.jpg", appConfig.url).toString(),
        },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        {
          property: "og:image:alt",
          content: `${appConfig.name} - ${orgConfig.shortName}`,
        },
        { property: "og:phone_number", content: orgConfig.contact.phone },
        { property: "og:country_name", content: "India" },
        { name: "twitter:card", content: "summary_large_image" },
        {
          name: "twitter:title",
          content: `${appConfig.name} | ${orgConfig.shortName}`,
        },
        { name: "twitter:description", content: appConfig.description },
        {
          name: "twitter:image",
          content: new URL(appConfig.logo, appConfig.url).toString(),
        },
        { name: "twitter:creator", content: "@kanakkholwal" },
        { name: "twitter:site", content: "@kanakkholwal" },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "stylesheet", href: loadingCss },
        { rel: "canonical", href: appConfig.url },
        { rel: "manifest", href: "/manifest.webmanifest" },
        { rel: "icon", href: "/favicon/favicon.ico" },
        { rel: "shortcut icon", href: "/favicon/icon.png" },
        { rel: "apple-touch-icon", href: "/favicon/apple-touch-icon.png" },
      ],
    }),
    errorComponent: RootError,
    notFoundComponent: RootNotFound,
    pendingComponent: RootPending,
    component: RootComponent,
    shellComponent: RootDocument,
  }
);

function RootComponent() {
  return (
    <Provider>
      <Outlet />
    </Provider>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen w-full antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(orgConfig.jsonLds.EducationalOrganization),
          }}
          id="json-ld-educational-organization"
          suppressHydrationWarning
        />
        {children}
        {/* In the shell, not Provider, so the root error screen gets it too. */}
        <FeedbackHost />
        {!import.meta.env.DEV && (
          <ThirdPartyScripts
            gaId={appConfig.verifications.google_analytics}
            adsenseClient={appConfig.verifications.google_adsense}
          />
        )}
        <Scripts />
      </body>
    </html>
  );
}

function RootError({ error, reset }: ErrorComponentProps) {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-screen w-full max-w-7xl items-center px-4 py-16 sm:px-6 lg:px-16"
    >
      <ErrorState variant="error" error={error} reset={reset} />
    </main>
  );
}

function RootNotFound() {
  return (
    <RailFrame>
      <RailRow label="Error 404" className="flex-1">
        <div className="px-1 pt-16 pb-14 sm:px-4 sm:pt-24 sm:pb-20 lg:px-16">
          <ErrorState variant="404" />
        </div>
      </RailRow>
    </RailFrame>
  );
}

function RootPending() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="boot fixed inset-0 z-100 grid place-items-center bg-canvas text-foreground"
    >
      <div className="boot-stack flex flex-col items-center gap-7">
        <ApplicationSvgLogo className="boot-mark size-11" aria-hidden="true" />
        <div className="boot-track relative h-0.5 w-24 overflow-hidden rounded-full bg-border">
          <span className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-primary" />
        </div>
        <span className="sr-only">Loading {appConfig.name}</span>
      </div>
    </div>
  );
}
