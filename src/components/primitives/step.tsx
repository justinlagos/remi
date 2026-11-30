"use client";

import { AnimatePresence, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { useStill } from "./motion";
import { stepVariants, stillVariants, type StepDirection } from "./motion-tokens";

/**
 * Steps of a flow, one at a time. A new step travels in along the brand angle (forward up and to
 * the right, back the other way) once the last one has left; under reduced motion it simply
 * replaces it. `stepKey` names the step, so a new one animates.
 */
export function StepTransition({ stepKey, direction, className, children }: {
  stepKey: string; direction: StepDirection; className?: string; children: ReactNode;
}) {
  const still = useStill();
  return (
    <AnimatePresence mode="wait" custom={direction} initial={!still}>
      <Step key={stepKey} direction={direction} still={still} className={className}>{children}</Step>
    </AnimatePresence>
  );
}

function Step({ direction, still, className, children }: { direction: StepDirection; still: boolean; className?: string; children: ReactNode }) {
  // A step on its way out cannot be used or read, so nothing finds it twice.
  const present = useIsPresent();
  return (
    <m.div className={className} data-direction={direction} custom={direction} inert={!present} aria-hidden={!present || undefined}
      variants={still ? stillVariants : stepVariants} initial="enter" animate="center" exit="exit">
      {children}
    </m.div>
  );
}
