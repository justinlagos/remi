/**
 * Facts the brand page draws: chapters, colour values, scales and logo geometry.
 *
 * Colour and scale values repeat what src/styles/tokens.css holds, because the page prints
 * them as text and computes contrast from them. data.test.ts fails if they drift apart.
 * Logo geometry is measured from the artwork in public/brand (see LOGO_GEOMETRY).
 */

export const CHAPTER_IDS = [
  "foundation", "logo", "symbol", "colour", "typography", "layout", "motion", "graphic-language",
  "iconography", "art-direction", "voice", "product", "applications", "accessibility", "governance", "downloads",
] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

export const chapterNumber = (id: ChapterId) => CHAPTER_IDS.indexOf(id) + 1;

/* ---- colour ---- */

export type ColourId =
  | "violet" | "midnight" | "softLilac" | "lime" | "lilac" | "violetStrong" | "violetDeep"
  | "canvas" | "surface" | "text" | "muted" | "success" | "warning" | "error" | "border" | "white";

export const COLOURS: Record<ColourId, { hex: string; token: string }> = {
  violet: { hex: "#5200EB", token: "--brand-violet" },
  midnight: { hex: "#110C26", token: "--brand-midnight" },
  softLilac: { hex: "#F3EFFF", token: "--brand-soft-lilac" },
  lime: { hex: "#D9FF68", token: "--brand-lime" },
  lilac: { hex: "#BDA4FF", token: "--brand-lilac" },
  violetStrong: { hex: "#4400C4", token: "--brand-violet-strong" },
  violetDeep: { hex: "#3A00A8", token: "--brand-violet-deep" },
  canvas: { hex: "#FFFFFF", token: "--color-background-screen" },
  surface: { hex: "#F3EFFF", token: "--color-background-emphasis" },
  text: { hex: "#110C26", token: "--color-content-primary" },
  muted: { hex: "#625D70", token: "--color-content-secondary" },
  success: { hex: "#067647", token: "--color-sentiment-positive" },
  warning: { hex: "#92400E", token: "--color-sentiment-warning" },
  error: { hex: "#B42318", token: "--color-sentiment-negative" },
  border: { hex: "#E3DFEB", token: "--color-border-neutral" },
  white: { hex: "#FFFFFF", token: "--color-content-on-accent" },
};

export const CORE_PALETTE: ColourId[] = ["violet", "midnight", "softLilac", "lime"];
export const SUPPORT_PALETTE: ColourId[] = ["lilac", "violetStrong", "violetDeep"];
/** Version 02's semantic set, in its order. */
export const SEMANTIC_PALETTE: ColourId[] = ["canvas", "surface", "text", "muted", "success", "warning", "error", "border"];

/** Text colour on each swatch, chosen for contrast. */
export const ON_SWATCH: Partial<Record<ColourId, "light" | "dark">> = {
  violet: "light", midnight: "light", violetStrong: "light", violetDeep: "light", text: "light", muted: "light",
  success: "light", warning: "light", error: "light",
};

export const MATRIX_FOREGROUNDS: ColourId[] = ["text", "muted", "violet", "lilac", "white", "lime", "success", "warning", "error"];
export const MATRIX_BACKGROUNDS: ColourId[] = ["canvas", "softLilac", "midnight", "violet"];

/** Brand rules that exclude a pairing whatever its ratio. */
export function excludedByRule(fg: ColourId, bg: ColourId): boolean {
  return fg === "lime" && bg !== "midnight";
}

/** Every token a contrast pair in brandEn.colour.pairs refers to, with its value. */
export const TOKEN_HEX: Record<string, string> = {
  "--color-content-primary": "#110C26",
  "--color-content-secondary": "#625D70",
  "--color-content-tertiary": "#706B7E",
  "--color-content-link": "#5200EB",
  "--color-content-on-accent": "#FFFFFF",
  "--color-background-screen": "#FFFFFF",
  "--color-background-emphasis": "#F3EFFF",
  "--color-background-inverse": "#110C26",
  "--color-interactive-primary": "#5200EB",
  "--color-interactive-primary-hover": "#4400C4",
  "--color-interactive-primary-pressed": "#3A00A8",
  "--color-sentiment-positive": "#067647",
  "--color-sentiment-positive-soft": "#ECFDF3",
  "--color-sentiment-warning": "#92400E",
  "--color-sentiment-warning-soft": "#FFF8EB",
  "--color-sentiment-negative": "#B42318",
  "--color-sentiment-negative-soft": "#FEF3F2",
  "--color-content-on-inverse-muted": "#B9B3CC",
  "--color-accent-on-inverse": "#BDA4FF",
  "--color-highlight-on-inverse": "#D9FF68",
  "--color-border-strong": "#8E889C",
  "--color-border-neutral": "#E3DFEB",
};

/* ---- type ---- */

export type TypeStyle = "display" | "h1" | "h2" | "h3" | "body" | "caption" | "label";
export const TYPE_SCALE: { style: TypeStyle; size: number; line: number; weight: number; token: string }[] = [
  { style: "display", size: 48, line: 56, weight: 900, token: "--type-display" },
  { style: "h1", size: 32, line: 40, weight: 700, token: "--type-h1" },
  { style: "h2", size: 24, line: 32, weight: 700, token: "--type-h2" },
  { style: "h3", size: 20, line: 28, weight: 700, token: "--type-h3" },
  { style: "body", size: 16, line: 24, weight: 400, token: "--type-body" },
  { style: "caption", size: 14, line: 20, weight: 400, token: "--type-caption" },
  { style: "label", size: 12, line: 16, weight: 700, token: "--type-label" },
];

/* ---- layout ---- */

export const SPACING = [4, 8, 12, 16, 24, 32, 40, 56, 64, 96, 128] as const;

/* ---- motion ---- */

export const DURATIONS: Record<string, string> = {
  "--duration-instant": "100ms",
  "--duration-fast": "160ms",
  "--duration-base": "240ms",
  "--duration-slow": "480ms",
  "--duration-scene": "900ms",
};
export const EASINGS: Record<string, string> = {
  "--ease-out": "cubic-bezier(0.22, 1, 0.36, 1)",
  "--ease-in-out": "cubic-bezier(0.65, 0, 0.35, 1)",
  "--ease-spring": "cubic-bezier(0.34, 1.4, 0.64, 1)",
};

/** Control points of a cubic-bezier() value, for drawing its curve. */
export function bezierPoints(value: string): [number, number, number, number] {
  const numbers = value.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
  if (numbers.length !== 4) throw new Error(`Not a cubic-bezier: ${value}`);
  return numbers as [number, number, number, number];
}

/* ---- logo geometry ---- */

/** The brand angle, in degrees from the horizontal (tokens.css --brand-angle). */
export const BRAND_ANGLE = 50;

/**
 * Measured from public/brand/remi-lockup-primary.svg. The symbol path is in the lockup's own
 * units (1149 by 261). Edge angles come from straight lines fitted (least squares) to points
 * sampled along the traced outline; each guide passes through the centroid of its edge.
 */
export const LOGO_GEOMETRY = {
  lockup: { width: 1149, height: 261 },
  symbol: { x0: 0, y0: 2.63, x1: 326.32, y1: 261.06 },
  wordmark: { x0: 381.83, capTop: 27.83, baseline: 251.21 },
  dotTop: -0.18,
  counterTop: 75.72,
  counterBottom: 133.84,
  /** Where the symbol's own coordinates start inside the square symbol files (455.5 by 455.5). */
  symbolFile: { size: 455.5, offsetX: 64.25, offsetY: 97.25 },
} as const;

/** Artboard width over the width of the R in the square symbol files (about 1.4). */
export const SYMBOL_ARTBOARD_RATIO = LOGO_GEOMETRY.symbolFile.size / (LOGO_GEOMETRY.symbol.x1 - LOGO_GEOMETRY.symbol.x0);
/** Image width that draws the R at `width` px. */
export const symbolImageWidth = (width: number) => Math.round(width * SYMBOL_ARTBOARD_RATIO * 10) / 10;

export const SYMBOL_HEIGHT = LOGO_GEOMETRY.symbol.y1 - LOGO_GEOMETRY.symbol.y0;
/** Clear space unit: a quarter of the symbol height. */
export const X_UNIT = SYMBOL_HEIGHT / 4;

export type EdgeId = "topCut" | "lowerOuter" | "lowerInner" | "legOuter" | "legInner";
/** lean "forward" rises to the right (/), "back" falls to the right (\). */
export const EDGES: { id: EdgeId; lean: "forward" | "back"; cx: number; cy: number; measured: number; guide: boolean; yFrom: number; yTo: number }[] = [
  { id: "topCut", lean: "back", cx: 31.0, cy: 39.6, measured: 50.52, guide: true, yFrom: -40, yTo: 112 },
  { id: "lowerOuter", lean: "forward", cx: 46.8, cy: 198.0, measured: 50.36, guide: true, yFrom: 300, yTo: 118 },
  { id: "lowerInner", lean: "forward", cx: 131.1, cy: 216.9, measured: 51.76, guide: false, yFrom: 0, yTo: 0 },
  { id: "legOuter", lean: "back", cx: 295.7, cy: 217.7, measured: 52.34, guide: true, yFrom: 150, yTo: 300 },
  { id: "legInner", lean: "back", cx: 201.6, cy: 216.3, measured: 51.48, guide: false, yFrom: 0, yTo: 0 },
];

/** End points of a guide line at `angle` through an edge's centroid, between two heights. */
export function guideLine(edge: (typeof EDGES)[number], angle = BRAND_ANGLE): [number, number, number, number] {
  const rad = (angle * Math.PI) / 180;
  const run = 1 / Math.tan(rad); // horizontal travel per unit of height
  const xAt = (y: number) => edge.cx + (edge.lean === "back" ? 1 : -1) * (y - edge.cy) * run;
  return [xAt(edge.yFrom), edge.yFrom, xAt(edge.yTo), edge.yTo];
}

/** Where a guide crosses a horizontal line. */
export function guideXAt(edge: (typeof EDGES)[number], y: number, angle = BRAND_ANGLE): number {
  const run = 1 / Math.tan((angle * Math.PI) / 180);
  return edge.cx + (edge.lean === "back" ? 1 : -1) * (y - edge.cy) * run;
}

/** Lockup facts derived from the geometry, rounded for print. */
export const LOCKUP_FACTS = {
  gapInX: (LOGO_GEOMETRY.wordmark.x0 - LOGO_GEOMETRY.symbol.x1) / X_UNIT,
  capRatio: (LOGO_GEOMETRY.wordmark.baseline - LOGO_GEOMETRY.wordmark.capTop) / SYMBOL_HEIGHT,
};

/* ---- artwork files ---- */

export const BRAND_DIR = "/brand";
export const PDF_FILE = "Remi-Brand-Standards-v03.pdf";
export const PDF_PATH = `${BRAND_DIR}/${PDF_FILE}`;
export const lockupSrc = (colourway: "primary" | "reversed" | "mono" | "white") => `${BRAND_DIR}/remi-lockup-${colourway}.svg`;
export const symbolSrc = (colour: "violet" | "midnight" | "white" | "lilac") => `${BRAND_DIR}/remi-symbol-${colour}.svg`;

/* ---- icons ---- */

/**
 * Status icon paths, as drawn by components/fields.tsx (NOTICE_ICON). That module does not
 * export them; data.test.ts checks these strings still appear in it.
 */
export const STATUS_ICON_PATHS = {
  positive: "M12 3a9 9 0 100 18 9 9 0 000-18zM8 12.5l2.75 2.75L16 9.5",
  caution: "M12 3.5L2.5 20h19zM12 10v4.5M12 17.25v.25",
  negative: "M8.25 3h7.5L21 8.25v7.5L15.75 21h-7.5L3 15.75v-7.5zM9 9l6 6M15 9l-6 6",
  neutral: "M12 3a9 9 0 100 18 9 9 0 000-18zM7.5 12h9",
} as const;
export type StatusTone = keyof typeof STATUS_ICON_PATHS;

/** The field error mark, ErrorMark in components/ui.tsx (16 px grid). */
export const ERROR_MARK_PATH = "M8 4.5v4M8 11.25v.25";

/** The send icon from components/ui.tsx, enlarged for the keyline drawing. */
export const SEND_ICON_PATH = "M12 19V5M5 12l7-7 7 7";

export const PRODUCT_ICON_NAMES = ["home", "list", "people", "send", "menu", "close", "back", "plus"] as const;
