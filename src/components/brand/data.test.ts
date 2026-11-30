import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { brandEn } from "@/messages/brand.en";
import { contrastRatio, formatRatio, hexToRgb, rate, relativeLuminance } from "./contrast";
import {
  CHAPTER_IDS, COLOURS, DURATIONS, EASINGS, EDGES, ERROR_MARK_PATH, LOCKUP_FACTS, SEND_ICON_PATH, SPACING, STATUS_ICON_PATHS,
  TOKEN_HEX, TYPE_SCALE, X_UNIT, bezierPoints, excludedByRule, guideXAt,
} from "./data";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const tokensCss = read("../../styles/tokens.css");

/** Value of a custom property in tokens.css, following var() references. */
function token(name: string, depth = 0): string {
  const match = new RegExp(`${name}:\\s*([^;]+);`).exec(tokensCss);
  if (!match) throw new Error(`${name} is not in tokens.css`);
  const value = match[1]!.trim();
  const ref = /^var\((--[\w-]+)\)$/.exec(value);
  return ref && depth < 5 ? token(ref[1]!, depth + 1) : value;
}

describe("brand data matches tokens.css", () => {
  it("colour values", () => {
    for (const [id, { hex, token: name }] of Object.entries(COLOURS)) expect(token(name).toUpperCase(), id).toBe(hex);
    for (const [name, hex] of Object.entries(TOKEN_HEX)) expect(token(name).toUpperCase(), name).toBe(hex);
  });

  it("every contrast pair refers to known tokens", () => {
    for (const pair of brandEn.colour.pairs) {
      expect(TOKEN_HEX[pair.fg], pair.fg).toBeDefined();
      expect(TOKEN_HEX[pair.bg], pair.bg).toBeDefined();
    }
  });

  it("type scale", () => {
    for (const row of TYPE_SCALE) {
      expect(token(row.token), row.token).toBe(`${row.weight} ${row.size / 16}rem/${row.line / 16}rem var(--font-family)`);
    }
  });

  it("spacing, motion and the brand angle", () => {
    for (const step of SPACING) expect(token(`--space-${step}`)).toBe(`${step}px`);
    for (const [name, value] of Object.entries(DURATIONS)) expect(token(name)).toBe(value);
    for (const [name, value] of Object.entries(EASINGS)) expect(token(name)).toBe(value);
    expect(token("--brand-angle")).toBe("50deg");
  });

  it("status icon paths are still the ones the product draws", () => {
    const form = read("../form.tsx");
    const ui = read("../ui.tsx");
    for (const path of Object.values(STATUS_ICON_PATHS)) expect(form).toContain(path);
    // The field error mark lives in ui.tsx (ErrorMark), shared by the form fields and the amount input.
    expect(ui).toContain(ERROR_MARK_PATH);
    expect(ui).toContain(SEND_ICON_PATH);
  });
});

describe("contrast", () => {
  it("matches known WCAG values", () => {
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 5);
    expect(relativeLuminance("#000000")).toBe(0);
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#5200EB", "#FFFFFF")).toBeCloseTo(8.21, 2);
  });

  it("rates against the AA and AAA thresholds without rounding up", () => {
    expect(rate(7)).toBe("aaa");
    expect(rate(4.5)).toBe("aa");
    expect(rate(4.499)).toBe("large");
    expect(rate(2.99)).toBe("fail");
    expect(formatRatio(4.4999)).toBe("4.49:1");
  });

  it("parses HEX", () => {
    expect(hexToRgb("#5200EB")).toEqual([82, 0, 235]);
    expect(() => hexToRgb("#FFF")).toThrow();
  });

  it("supports the colour rules stated on the page", () => {
    const { lime, midnight, violet, canvas, softLilac, lilac } = Object.fromEntries(Object.entries(COLOURS).map(([k, v]) => [k, v.hex]));
    // Signal Lime passes on Midnight and fails on the light surfaces.
    expect(contrastRatio(lime!, midnight!)).toBeGreaterThan(7);
    expect(contrastRatio(lime!, canvas!)).toBeLessThan(3);
    expect(contrastRatio(lime!, softLilac!)).toBeLessThan(3);
    // It also passes on Violet, which is why the page excludes that pairing by rule, not by ratio.
    expect(contrastRatio(lime!, violet!)).toBeGreaterThan(4.5);
    expect(excludedByRule("lime", "violet")).toBe(true);
    expect(excludedByRule("lime", "midnight")).toBe(false);
    // The colourways that fail.
    expect(contrastRatio(violet!, midnight!)).toBeLessThan(3);
    expect(contrastRatio(lilac!, canvas!)).toBeLessThan(3);
  });
});

describe("logo geometry", () => {
  it("guides run at the brand angle and the measured edges sit near it", () => {
    for (const edge of EDGES) expect(Math.abs(edge.measured - 50), edge.id).toBeLessThan(2.5);
    const top = EDGES.find((edge) => edge.id === "topCut")!;
    // The top cut guide meets the top of the symbol at its corner.
    expect(guideXAt(top, 2.63)).toBeCloseTo(0, 0);
  });

  it("derives the facts printed on the page", () => {
    expect(X_UNIT).toBeCloseTo(64.6, 1);
    expect(LOCKUP_FACTS.gapInX).toBeCloseTo(0.86, 2);
    expect(LOCKUP_FACTS.capRatio).toBeCloseTo(0.86, 2);
    expect(bezierPoints(EASINGS["--ease-out"]!)).toEqual([0.22, 1, 0.36, 1]);
  });

  it("has a chapter entry in the copy for every chapter", () => {
    for (const id of CHAPTER_IDS) expect(brandEn.chapters[id].name, id).toMatch(/\w/);
  });
});
