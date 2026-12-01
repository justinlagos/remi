/**
 * Draws the installable app's icons (src/app/manifest.ts) from the brand symbol artwork in
 * public/brand/, and writes them to public/icons/. The PNGs are committed; run this again only
 * when the artwork or the brand colours change:
 *
 *   node scripts/pwa-icons.mjs
 *
 * - icon-192.png, icon-512.png: the white R on a Remi Violet tile with rounded corners, the same
 *   drawing as src/app/icon.svg ("any" purpose).
 * - icon-maskable-192.png, icon-maskable-512.png: full-bleed violet with the R inside the central
 *   safe zone (a circle 80% of the icon wide), so any mask shape the platform applies keeps it whole.
 *
 * Colours come from COLOURS in src/components/brand/data.ts (checked against tokens.css by its unit
 * test), read through Node's TypeScript type stripping (Node 22.18 or later).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { COLOURS } from "../src/components/brand/data.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artwork = readFileSync(resolve(root, "public/brand/remi-symbol-white.svg"), "utf8");
const outDir = resolve(root, "public/icons");

// The symbol file centres the R on a 455.5 artboard: translate to the centre, scale, then move
// the R's own centre (163.5, 130.5) to the origin. Only the path is reused, recoloured from the brand data.
const BOARD = 455.5;
const path = /<path\b[^>]*\bd="([^"]+)"/.exec(artwork)?.[1];
if (!path) throw new Error("No path found in public/brand/remi-symbol-white.svg");

function drawing({ maskable }) {
  const tile = maskable
    ? `<rect width="${BOARD}" height="${BOARD}" fill="${COLOURS.violet.hex}"/>`
    : `<rect width="${BOARD}" height="${BOARD}" rx="102.5" fill="${COLOURS.violet.hex}"/>`;
  // 0.66 matches src/app/icon.svg. For maskable icons the R's half diagonal (about 208.5 units at
  // scale 1) times the scale must stay inside the safe circle's radius (40% of 455.5, about 182).
  const scale = maskable ? 0.58 : 0.66;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOARD} ${BOARD}">${tile}`
    + `<g transform="translate(${BOARD / 2} ${BOARD / 2}) scale(${scale}) translate(-163.5 -130.5)">`
    + `<path fill-rule="evenodd" fill="${COLOURS.white.hex}" d="${path}"/></g></svg>`;
}

mkdirSync(outDir, { recursive: true });
for (const maskable of [false, true]) {
  for (const size of [192, 512]) {
    const png = new Resvg(drawing({ maskable }), { fitTo: { mode: "width", value: size } }).render().asPng();
    const file = resolve(outDir, `icon-${maskable ? "maskable-" : ""}${size}.png`);
    writeFileSync(file, png);
    console.log(`${file.slice(root.length + 1)} (${png.length} bytes)`);
  }
}
