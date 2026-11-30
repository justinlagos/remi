import localFont from "next/font/local";

/**
 * Lato for the public site, loaded with next/font from the same @fontsource files the app uses.
 * next/font preloads the files and adds a fallback face with Lato's metrics.
 *
 * The 900 weight is the display type: huge headlines where one re-wrapped line moves the whole
 * scene (layout shift). It is its own face with display "optional": it is preloaded, used when
 * it arrives within the browser's short block period, and otherwise the metric-matched fallback
 * stays for that page view, so the headline never re-wraps under the reader. Body weights swap.
 * marketing.css reads them as --mkt-font and --mkt-font-display, with the brand stack as fallback.
 */
export const marketingFont = localFont({
  src: [
    { path: "../../../node_modules/@fontsource/lato/files/lato-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../../node_modules/@fontsource/lato/files/lato-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--mkt-font",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const marketingDisplayFont = localFont({
  src: [{ path: "../../../node_modules/@fontsource/lato/files/lato-latin-900-normal.woff2", weight: "900", style: "normal" }],
  variable: "--mkt-font-display",
  display: "optional",
  adjustFontFallback: "Arial",
});
