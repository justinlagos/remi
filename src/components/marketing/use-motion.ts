"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { INTRO_ELEMENT_ID } from "./intro-script";

/** A media query as React state. `serverValue` is used for the server render and hydration. */
export function useMediaQuery(query: string, serverValue = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function useReducedMotion(): boolean {
  return useMediaQuery(REDUCED_MOTION, false);
}

/** Whether the tab is visible (Page Visibility API). */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      document.addEventListener("visibilitychange", onChange);
      return () => document.removeEventListener("visibilitychange", onChange);
    },
    () => document.visibilityState === "visible",
    () => true,
  );
}

/** Whether the browser asks to save data (Network Information API, where supported). */
export function useSaveData(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData),
    () => false,
  );
}

/**
 * Whether the landing page's intro curtain is still up (intro.tsx sets data-state on it before
 * first paint). Entrances that belong to the opening scene wait for it, so they are seen.
 */
export function useIntroPlaying(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const intro = document.getElementById(INTRO_ELEMENT_ID);
      if (!intro) return () => {};
      const watcher = new MutationObserver(onChange);
      watcher.observe(intro, { attributes: true, attributeFilter: ["data-state"] });
      return () => watcher.disconnect();
    },
    () => {
      const state = document.getElementById(INTRO_ELEMENT_ID)?.getAttribute("data-state");
      return state === "play" || state === "skip";
    },
    () => false,
  );
}

/** Whether any part of the element is on screen. False until measured. */
export function useInView(ref: RefObject<Element | null>, rootMargin = "0px"): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), { rootMargin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, rootMargin]);
  return inView;
}
