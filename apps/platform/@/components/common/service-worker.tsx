"use client";

import { useEffect } from "react";

// Production only: in dev a worker would keep serving stale files across restarts.
export function ServiceWorker() {
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("[sw] registration failed", error);
    });
  }, []);
  return null;
}
