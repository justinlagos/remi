"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { useMediaQuery } from "@/lib/use-media-query";

// Loaded after the first paint, so the features ship in their own chunk (decision 16).
// domMax adds layout animation (the sliding filter indicator) and drag (the bottom sheet).
const loadFeatures = () => import("./motion-features").then((module) => module.default);

/** True when the user asked for reduced motion; follows the setting if it changes. */
export function useStill(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

/**
 * Motion for the whole app. Under prefers-reduced-motion nothing animates: Motion's "user" mode
 * drops transforms, and skipAnimations sets every other value at once, so overlays and steps
 * appear in their final state.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const still = useStill();
  return (
    <LazyMotion features={loadFeatures}>
      <MotionConfig reducedMotion="user" skipAnimations={still}>{children}</MotionConfig>
    </LazyMotion>
  );
}
