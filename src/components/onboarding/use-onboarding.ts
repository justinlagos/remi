"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, type RefCallback } from "react";
import { api, type Onboarding } from "@/lib/api";
import { t } from "@/messages/en";
import { onboardingPath, returnPathFrom } from "./steps";

/** The `?return=` path of this screen, if it is a same-site path. */
export function useReturnPath(): string | null {
  return returnPathFrom(useSearchParams().get("return"));
}

/**
 * Moves on once a step is done: back to the return path when the screen was opened with one,
 * otherwise to the next unfinished step (or Remi). Pass the onboarding state a call just returned
 * to save a request. Rejects if the state cannot be loaded, so the screen can offer a retry.
 */
export function useFinishStep(): (latest?: Onboarding) => Promise<void> {
  const router = useRouter();
  const returnTo = useReturnPath();
  return useCallback(async (latest?: Onboarding) => {
    if (returnTo) { router.push(returnTo); return; }
    router.push(onboardingPath(latest ?? await api.getOnboarding()));
  }, [returnTo, router]);
}

/** Each screen's h1 takes focus as it appears, so keyboard and screen reader users land on it. */
export function useHeadingFocus(): RefCallback<HTMLHeadingElement> {
  return useCallback((node: HTMLHeadingElement | null) => { node?.focus({ preventScroll: true }); }, []);
}

export const asError = (reason: unknown): Error => (reason instanceof Error ? reason : new Error(t("error.generic")));

/** Copies text, and says whether it worked (the clipboard can be blocked or missing). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
