"use client";

import { LazyMotion, MotionConfig, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

// Loaded after the first paint, so the features ship in their own chunk (decision 16).
// domMax adds layout animation (the sliding filter indicator) and drag (the bottom sheet).
const loadFeatures = () => import("./motion-features").then((module) => module.default);

/**
 * Motion for the whole app. Under prefers-reduced-motion nothing animates: Motion's "user" mode
 * drops transforms, and skipAnimations sets every other value at once, so overlays and steps
 * appear in their final state.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion() ?? false;
  return (
    <LazyMotion features={loadFeatures}>
      <MotionConfig reducedMotion="user" skipAnimations={reduced}>{children}</MotionConfig>
    </LazyMotion>
  );
}

/** True when the user asked for reduced motion. Use it to choose still variants. */
export function useStill(): boolean {
  return useReducedMotion() ?? false;
}
