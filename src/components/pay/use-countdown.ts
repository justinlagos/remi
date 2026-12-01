"use client";

import { useSyncExternalStore } from "react";

/** The clock in whole seconds, ticking once a second. 0 on the server, where nothing is counted down. */
export function useSeconds(): number {
  return useSyncExternalStore(
    (onChange) => { const timer = window.setInterval(onChange, 1000); return () => window.clearInterval(timer); },
    () => Math.floor(Date.now() / 1000),
    () => 0,
  );
}

/**
 * Seconds left until `expiresAt`, worked out from the backend's time on the quote. `ready` is false
 * until the browser clock has been read, so nothing shows as expired during the first render.
 */
export function useCountdown(expiresAt: string): { left: number; expired: boolean; ready: boolean; text: string } {
  const now = useSeconds();
  const left = Math.max(0, Math.floor(Date.parse(expiresAt) / 1000) - now);
  return { left, expired: now > 0 && left === 0, ready: now > 0, text: clock(left) };
}

/** "0:27", "4:05". */
export function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}
