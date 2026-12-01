"use client";

import { useEffect } from "react";

/**
 * Registers the service worker (public/sw.js) in production builds only, so development keeps
 * live reloading. It caches the app shell and answers with the offline page when the network
 * is down. Nothing to render.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  }, []);
  return null;
}
