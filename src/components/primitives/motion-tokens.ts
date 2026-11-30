/**
 * The brand motion tokens (src/styles/tokens.css) as numbers for Motion, which cannot read CSS
 * variables for durations and easings. `motion-tokens.test.ts` fails if they drift from the CSS.
 */
export const DURATION = {
  instant: 0.1,
  fast: 0.16,
  base: 0.24,
  slow: 0.48,
} as const;

export const EASE = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** The R's diagonal, --brand-angle. */
export const BRAND_ANGLE = 50;
/** How far a step travels, --motion-distance. */
export const MOTION_DISTANCE = 24;
/** How far a small overlay (menu, select, tooltip) rises, --motion-rise. */
export const MOTION_RISE = 8;
/** Delay between list items entering, --motion-stagger. */
export const MOTION_STAGGER = 0.04;

/**
 * A point `distance` px along the brand angle. Positive is forward: up and to the right.
 * Negative is where forward movement comes from: down and to the left.
 */
export function alongBrandAngle(distance: number): { x: number; y: number } {
  const radians = (BRAND_ANGLE * Math.PI) / 180;
  const round = (value: number) => Math.round(value * 100) / 100 || 0;
  return { x: round(Math.cos(radians) * distance), y: round(-Math.sin(radians) * distance) };
}

export type StepDirection = "forward" | "back";

/**
 * Step transitions: a forward step comes in from down-left and leaves up-right, along the 50
 * degree diagonal; going back reverses both. Pass the direction as AnimatePresence `custom` so the
 * leaving step uses the latest one.
 */
export const stepVariants = {
  enter: (direction: StepDirection) => ({ opacity: 0, ...alongBrandAngle(direction === "forward" ? -MOTION_DISTANCE : MOTION_DISTANCE) }),
  center: { opacity: 1, x: 0, y: 0, transition: { duration: DURATION.base, ease: EASE.out } },
  exit: (direction: StepDirection) => ({
    opacity: 0, ...alongBrandAngle(direction === "forward" ? MOTION_DISTANCE / 2 : -MOTION_DISTANCE / 2),
    transition: { duration: DURATION.fast, ease: EASE.out },
  }),
};

/** Nothing moves: the same names, so a component can swap variant sets without other changes. */
export const stillVariants = {
  enter: { opacity: 1 },
  center: { opacity: 1 },
  exit: { opacity: 1, transition: { duration: 0 } },
};
