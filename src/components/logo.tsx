/**
 * The Remi logo. Always artwork, never typeset text (brand standards: "Do not rebuild").
 *
 * - lockup: symbol plus wordmark. Minimum 100 px wide on screen.
 * - symbol: the standalone R, for compact placements where the name is already established.
 *   Minimum 24 px wide.
 * Use a supplied colourway; do not recolour the artwork with CSS.
 */
type Colourway = "primary" | "reversed" | "mono" | "white";
type SymbolColour = "violet" | "midnight" | "white" | "lilac";

const LOCKUP_RATIO = 1149 / 261;

export function Logo({ height = 28, colourway = "primary", className }: { height?: number; colourway?: Colourway; className?: string }) {
  const width = Math.max(100, Math.round(height * LOCKUP_RATIO));
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static SVG artwork, no optimisation needed
    <img src={`/brand/remi-lockup-${colourway}.svg`} alt="Remi" width={width} height={Math.round(width / LOCKUP_RATIO)} className={className} draggable={false} />
  );
}

export function LogoSymbol({ size = 32, colour = "violet", className, decorative = false }: { size?: number; colour?: SymbolColour; className?: string; decorative?: boolean }) {
  const s = Math.max(24, size);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static SVG artwork, no optimisation needed
    <img src={`/brand/remi-symbol-${colour}.svg`} alt={decorative ? "" : "Remi"} aria-hidden={decorative || undefined} width={s} height={s} className={className} draggable={false} />
  );
}
