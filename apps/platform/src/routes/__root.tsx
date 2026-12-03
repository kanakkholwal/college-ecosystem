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
import { GoogleAnalytics } from "~/lib/analytics";
import { appConfig, orgConfig } from "~/project.config";
import { Provider } from "~/provider";
import appCss from "~/styles/global.css?url";

export const Route = createRootRoute({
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
      { rel: "canonical", href: appConfig.url },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "icon", href: "/favicon/favicon.ico" },
      { rel: "shortcut icon", href: "/favicon/icon.png" },
      { rel: "apple-touch-icon", href: "/favicon/apple-touch-icon.png" },
    ],
  }),
  errorComponent: RootError,
  notFoundComponent: RootNotFound,
  component: RootComponent,
  shellComponent: RootDocument,
});

function RootComponent() {
  return (
    <Provider>
      <Outlet />
    </Provider>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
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
        {!import.meta.env.DEV && (
          <>
            <script
              id="adsense-script"
              async
              src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${appConfig.verifications.google_adsense}`}
              crossOrigin="anonymous"
            />
            <GoogleAnalytics gaId={appConfig.verifications.google_analytics} />
          </>
        )}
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
