"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Visitor counts with Vercel Web Analytics: page views, countries, devices and where people came
 * from. It sets no cookies. Query strings are dropped before a view is sent, so a payment slip id
 * or a return path in the address never leaves the device; pages are grouped by route.
 */
export function SiteAnalytics() {
  return <Analytics beforeSend={(event: BeforeSendEvent) => ({ ...event, url: event.url.split(/[?#]/)[0] ?? event.url })} />;
}
