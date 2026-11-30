/**
 * WCAG 2.2 contrast, computed from HEX values. Pure functions so the brand page and its
 * unit test share one implementation. Ratios are compared unrounded, as WCAG requires.
 */

export function hexToRgb(hex: string): [number, number, number] {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) throw new Error(`Not a six-digit HEX colour: ${hex}`);
  const value = match[1]!;
  return [0, 2, 4].map((start) => parseInt(value.slice(start, start + 2), 16)) as [number, number, number];
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export type Rating = "aaa" | "aa" | "large" | "fail";

/** AAA 7:1, AA 4.5:1 for any text, 3:1 for large text, icons and control borders. */
export function rate(ratio: number): Rating {
  if (ratio >= 7) return "aaa";
  if (ratio >= 4.5) return "aa";
  if (ratio >= 3) return "large";
  return "fail";
}

/** Two decimals, truncated rather than rounded so 4.499 never shows as 4.50. */
export function formatRatio(ratio: number): string {
  return `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;
}

export function rgbText(hex: string): string {
  return hexToRgb(hex).join(", ");
}
