"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { api, type AppNotification } from "@/lib/api";
import { t } from "@/messages/en";

/**
 * The number of unread notifications, for the bell in the shell. One count per page load, shared
 * by every component that asks: it is fetched when the first one mounts, again on each navigation,
 * when the tab comes back into view and every 30 seconds while it is in view. The notification
 * centre updates it at once when it marks notifications read.
 *
 *   const unread = useUnreadNotificationCount(); // null until the first answer
 *   <Link href="/notifications" aria-label={unreadLabel(unread)}>…</Link>
 */
const POLL_MS = 30_000;

let count: number | null = null;
let inflight: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

export const countUnread = (items: AppNotification[]) => items.filter((item) => !item.read).length;

function emit() {
  for (const listener of listeners) listener();
}

/** The count as last known: null until the first answer. */
export const unreadNotificationCount = () => count;

/** Sets the count straight away, for example after marking notifications read. */
export function setUnreadNotificationCount(next: number) {
  if (next === count) return;
  count = next;
  emit();
}

/** Asks the backend again. A failure keeps the last count. */
export function refreshUnreadNotifications(): Promise<void> {
  inflight ??= api.getNotifications()
    .then((items) => setUnreadNotificationCount(countUnread(items)), () => undefined)
    .finally(() => { inflight = null; });
  return inflight;
}

function onVisible() {
  if (document.visibilityState === "visible") void refreshUnreadNotifications();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", onVisible);
    timer = setInterval(() => { if (document.visibilityState === "visible") void refreshUnreadNotifications(); }, POLL_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      document.removeEventListener("visibilitychange", onVisible);
      if (timer !== null) clearInterval(timer);
      timer = null;
    }
  };
}

export function useUnreadNotificationCount(): number | null {
  const pathname = usePathname();
  const value = useSyncExternalStore(subscribe, unreadNotificationCount, () => null);
  useEffect(() => { void refreshUnreadNotifications(); }, [pathname]);
  return value;
}

/** The bell's accessible name: "Notifications", or "Notifications, 3 unread". */
export function unreadLabel(unread: number | null): string {
  if (!unread) return t("account.bell.label");
  return unread === 1 ? t("account.bell.labelUnreadOne") : t("account.bell.labelUnread", { count: unread });
}
