/**
 * Abstract illustrations drawn from brand tokens (fills come from marketing.css classes).
 * Decorative only, so they are hidden from assistive technology.
 */
const svgProps = { className: "mkt-art", viewBox: "0 0 96 96", "aria-hidden": true, focusable: false } as const;

/** Two points joined by a route: money leaving one place and arriving in another. */
export function SendArt() {
  return (
    <svg {...svgProps}>
      <rect className="mkt-art__ground" x="0" y="0" width="96" height="96" rx="20" />
      <path className="mkt-art__line" d="M24 70 C 24 40, 56 64, 70 28" />
      <circle className="mkt-art__ink" cx="24" cy="70" r="8" />
      <circle className="mkt-art__strong" cx="70" cy="28" r="12" />
      <circle className="mkt-art__ground" cx="70" cy="28" r="4" />
    </svg>
  );
}

/** Three stacked bands of different weights: separate balances held side by side. */
export function BalancesArt() {
  return (
    <svg {...svgProps}>
      <rect className="mkt-art__ground" x="0" y="0" width="96" height="96" rx="20" />
      <rect className="mkt-art__soft" x="16" y="18" width="64" height="16" rx="8" />
      <rect className="mkt-art__strong" x="16" y="40" width="48" height="16" rx="8" />
      <rect className="mkt-art__ink" x="16" y="62" width="30" height="16" rx="8" />
    </svg>
  );
}

/** A small grid of people as dots, with one picked out. */
export function RecipientsArt() {
  const dots = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => ({ x: 26 + col * 22, y: 26 + row * 22, key: `${row}${col}` })));
  return (
    <svg {...svgProps}>
      <rect className="mkt-art__ground" x="0" y="0" width="96" height="96" rx="20" />
      {dots.map((dot) => <circle key={dot.key} className={dot.key === "12" ? "mkt-art__strong" : "mkt-art__soft"} cx={dot.x} cy={dot.y} r="7" />)}
      <circle className="mkt-art__ring" cx="70" cy="48" r="11.5" />
    </svg>
  );
}
