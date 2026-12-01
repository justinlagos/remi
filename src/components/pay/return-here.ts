"use client";

import { usePathname } from "next/navigation";
import { withReturn } from "@/components/onboarding/steps";

/**
 * The path that brings the user back to this payment after a detour to set a PIN, turn on the
 * authenticator or raise their limits. The classic flow reopens a slip from `?intent=`; a Remi
 * thread keeps its own path.
 */
export function returnHerePath(pathname: string, intentId?: string): string {
  if (pathname === "/send" && intentId) return `/send?intent=${encodeURIComponent(intentId)}`;
  return pathname;
}

/** `href` (an onboarding screen) with a return path to the current payment. */
export function useDetourHref(href: string, intentId?: string): string {
  const pathname = usePathname();
  return withReturn(href, returnHerePath(pathname, intentId));
}
