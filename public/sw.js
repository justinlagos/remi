/*
 * Remi's service worker, registered by components/profile/service-worker.tsx in production builds.
 *
 * - Install: caches the offline page (/offline) with every built asset it names (styles, scripts,
 *   preloaded fonts), the manifest, the icons and the lockup, so the page renders with no network.
 * - Navigations go to the network as usual. Only when the network cannot be reached does the
 *   worker answer with the cached offline page; its Try again reloads the page that was asked for.
 * - Built assets under /_next/static/ have content-hashed names and never change, so they are
 *   served from the cache once seen (cache first), which keeps the app shell loading quickly.
 * - Nothing else is cached: no signed-in page, no API response, no request other than GET, and no
 *   other origin. Account data is never kept by the worker.
 *
 * Change VERSION when this file's caching changes; activating a new version drops the old caches.
 */
const VERSION = "remi-shell-v1";
const OFFLINE_URL = "/offline";
const SHELL = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/brand/remi-lockup-primary.svg"];
const STATIC_PREFIX = "/_next/static/";

/** Every /_next/static/ file the offline page's HTML names, including those in its inline scripts. */
function assetsIn(html) {
  const found = html.match(/\/_next\/static\/[^"'\\\s)?#]+\.(?:js|css|woff2?|png|svg|webp)/g) ?? [];
  return [...new Set(found)];
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    const page = await fetch(OFFLINE_URL, { cache: "reload" });
    if (!page.ok) throw new Error(`The offline page answered ${page.status}.`);
    const html = await page.clone().text();
    await cache.put(OFFLINE_URL, page);
    // The page itself is required; each asset is best effort, so one missing file cannot stop the install.
    await Promise.allSettled([...SHELL, ...assetsIn(html)].map((url) => cache.add(url)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION) await caches.delete(key);
    await self.clients.claim();
  })());
});

async function offlinePage() {
  return (await caches.match(OFFLINE_URL)) ?? Response.error();
}

async function cacheFirst(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    caches.open(VERSION).then((cache) => cache.put(request, copy)).catch(() => undefined);
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(offlinePage));
    return;
  }
  if (url.pathname.startsWith(STATIC_PREFIX) || SHELL.includes(url.pathname)) event.respondWith(cacheFirst(request));
});
