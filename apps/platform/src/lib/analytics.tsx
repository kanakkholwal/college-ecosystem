import { useEffect } from "react";

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

function injectScript(id: string, src: string, crossOrigin?: string) {
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  if (crossOrigin) script.crossOrigin = crossOrigin;
  document.head.appendChild(script);
}

/**
 * Injects AdSense and gtag.js after hydration, like next/script's
 * afterInteractive. Rendered as tags they mutate the DOM before React
 * hydrates and every page fails hydration.
 */
export function ThirdPartyScripts({
  gaId,
  adsenseClient,
}: {
  gaId: string;
  adsenseClient: string;
}) {
  useEffect(() => {
    window.dataLayer = window.dataLayer || [];
    window.gtag ??= function gtag() {
      // gtag.js reads the `arguments` object itself, not an array.
      // biome-ignore lint/complexity/noArguments: required by gtag.js
      window.dataLayer?.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", gaId);
    injectScript(
      "gtag-script",
      `https://www.googletagmanager.com/gtag/js?id=${gaId}`
    );
    injectScript(
      "adsense-script",
      `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`,
      "anonymous"
    );
  }, [gaId, adsenseClient]);
  return null;
}

/** Forwards straight to gtag, so it is a no-op when the script has not loaded. */
export function sendGAEvent(...args: unknown[]) {
  window.gtag?.(...args);
}
