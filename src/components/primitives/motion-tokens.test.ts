import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BRAND_ANGLE, DURATION, EASE, MOTION_DISTANCE, MOTION_RISE, MOTION_STAGGER, alongBrandAngle, stepVariants } from "./motion-tokens";

const css = readFileSync(fileURLToPath(new URL("../../styles/tokens.css", import.meta.url)), "utf8");
const token = (name: string) => {
  const match = new RegExp(`${name}:\\s*([^;]+);`).exec(css);
  if (!match) throw new Error(`${name} is missing from tokens.css`);
  return match[1]!.trim();
};
const bezier = (value: string) => value.replace(/^cubic-bezier\(|\)$/g, "").split(",").map(Number);

describe("motion tokens match tokens.css", () => {
  it("durations", () => {
    expect(`${DURATION.instant * 1000}ms`).toBe(token("--duration-instant"));
    expect(`${DURATION.fast * 1000}ms`).toBe(token("--duration-fast"));
    expect(`${DURATION.base * 1000}ms`).toBe(token("--duration-base"));
    expect(`${DURATION.slow * 1000}ms`).toBe(token("--duration-slow"));
  });
  it("easings", () => {
    expect(EASE.out).toEqual(bezier(token("--ease-out")));
    expect(EASE.inOut).toEqual(bezier(token("--ease-in-out")));
  });
  it("angle, distances and stagger", () => {
    expect(`${BRAND_ANGLE}deg`).toBe(token("--brand-angle"));
    expect(`${MOTION_DISTANCE}px`).toBe(token("--motion-distance"));
    expect(`${MOTION_RISE}px`).toBe(token("--motion-rise"));
    expect(`${MOTION_STAGGER * 1000}ms`).toBe(token("--motion-stagger"));
  });
});

describe("movement along the brand angle", () => {
  it("forward is up and to the right at 50 degrees", () => {
    const { x, y } = alongBrandAngle(24);
    expect(x).toBeGreaterThan(0);
    expect(y).toBeLessThan(0);
    expect((Math.atan2(-y, x) * 180) / Math.PI).toBeCloseTo(50, 0);
    expect(Math.hypot(x, y)).toBeCloseTo(24, 1);
  });
  it("a forward step comes from down-left and leaves up-right; back reverses both", () => {
    const forwardIn = stepVariants.enter("forward");
    const forwardOut = stepVariants.exit("forward");
    expect(forwardIn.x).toBeLessThan(0);
    expect(forwardIn.y).toBeGreaterThan(0);
    expect(forwardOut.x).toBeGreaterThan(0);
    expect(forwardOut.y).toBeLessThan(0);
    const backIn = stepVariants.enter("back");
    expect(backIn.x).toBeGreaterThan(0);
    expect(backIn.y).toBeLessThan(0);
  });
});
