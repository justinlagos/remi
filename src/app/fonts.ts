import localFont from "next/font/local";

/**
 * Lato for the product (app, flows, auth, brand pages), from the same @fontsource files the
 * marketing site loads in (marketing)/fonts.ts. next/font preloads the Latin files and adds a
 * fallback face sized to Lato's metrics, so the first paint has the right line lengths and the
 * swap to Lato does not move the layout. tokens.css reads it as --font-app.
 */
export const appFont = localFont({
  src: [
    { path: "../../node_modules/@fontsource/lato/files/lato-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../node_modules/@fontsource/lato/files/lato-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../../node_modules/@fontsource/lato/files/lato-latin-900-normal.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-app",
  display: "swap",
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

/**
 * Lato's extended Latin (names such as "Şahin" or "Łucja"), downloaded only when a page uses
 * one of those letters. It comes first in the stack with its own unicode range, so it applies
 * to those letters only and the Latin face above handles everything else.
 */
export const appFontExtended = localFont({
  src: [
    { path: "../../node_modules/@fontsource/lato/files/lato-latin-ext-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../node_modules/@fontsource/lato/files/lato-latin-ext-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../../node_modules/@fontsource/lato/files/lato-latin-ext-900-normal.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-app-extended",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});
