"use client";

import { useMemo } from "react";
import { qrDrawing } from "./qr";

/**
 * A QR code drawn as SVG from its module matrix: dark modules on a light square with the quiet
 * zone, in the product's ink and canvas colours (onboarding.css). `label` is its accessible name.
 */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, path } = useMemo(() => qrDrawing(value), [value]);
  return (
    <svg className="onb-qr" role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" data-testid="mfa-qr">
      <rect className="onb-qr__light" width={size} height={size} />
      <path className="onb-qr__dark" d={path} />
    </svg>
  );
}
