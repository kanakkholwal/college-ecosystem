type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

/** Loads gtag.js and points it at the given measurement id. */
export function GoogleAnalytics({ gaId }: { gaId: string }) {
  return (
    <>
      <script
        async
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <script
        dangerouslySetInnerHTML={{
          __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${gaId}');`,
        }}
      />
    </>
  );
}

/** Forwards straight to gtag, so it is a no-op when the script has not loaded. */
export function sendGAEvent(...args: unknown[]) {
  window.gtag?.(...args);
}
