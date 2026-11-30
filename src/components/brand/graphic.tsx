/* eslint-disable @next/next/no-img-element -- static SVG artwork from public/brand */
import type { CSSProperties } from "react";
import { brandEn } from "@/messages/brand.en";
import { BRAND_ANGLE, symbolSrc } from "./data";
import { Figure } from "./parts";

const copy = brandEn.graphic;

type Crop = { id: "violet" | "midnight" | "lilac"; symbol: "white" | "lilac" | "violet"; scale: number; x: number; y: number };

/**
 * An oversized crop of the symbol: the square symbol file scaled to `scale` times the
 * frame's height and shifted by x and y (fractions of the frame), clipped by the frame.
 */
export function SymbolCrop({ crop, className }: { crop: Crop; className?: string }) {
  const style = { "--bs-crop-scale": crop.scale, "--bs-crop-x": crop.x, "--bs-crop-y": crop.y } as CSSProperties;
  return (
    <div className={["bs-crop", `bs-surface--${crop.id === "lilac" ? "softLilac" : crop.id}`, className].filter(Boolean).join(" ")} style={style} aria-hidden="true">
      <img className="bs-crop__art" src={symbolSrc(crop.symbol)} alt="" />
    </div>
  );
}

export const CROPS: Crop[] = [
  { id: "violet", symbol: "white", scale: 1.6, x: 0.25, y: -0.22 },
  { id: "midnight", symbol: "lilac", scale: 2, x: -0.01, y: -0.18 },
  { id: "lilac", symbol: "violet", scale: 1.7, x: -0.38, y: -0.2 },
];

export function SymbolCrops() {
  return (
    <ul className="bs-grid bs-grid--3 bs-crops">
      {CROPS.map((crop) => (
        <li key={crop.id}><Figure caption={copy.crops[crop.id]}><SymbolCrop crop={crop} /></Figure></li>
      ))}
    </ul>
  );
}

type RhythmProps = { count: number; surface: "midnight" | "softLilac" | "violet"; width?: number; height?: number; barWidth?: number; gap?: number; className?: string };

/**
 * Parallel bars at the brand angle, generated from the count and the angle. Colours step
 * from Lilac towards deep violet; on Violet they step from white to Lilac.
 */
export function Rhythm({ count, surface, width = 400, height = 240, barWidth = 36, gap = 28, className }: RhythmProps) {
  const pad = height * 0.14;
  const barHeight = height - 2 * pad;
  const run = barHeight / Math.tan((BRAND_ANGLE * Math.PI) / 180);
  const total = count * barWidth + (count - 1) * gap + run;
  const start = (width - total) / 2;
  const bars = Array.from({ length: count }, (_, index) => {
    const x = start + index * (barWidth + gap);
    const share = count === 1 ? 0 : Math.round((index / (count - 1)) * 100);
    const fill = surface === "violet"
      ? `color-mix(in srgb, var(--color-content-on-accent), var(--brand-lilac) ${share}%)`
      : `color-mix(in oklab, var(--brand-lilac), var(--brand-violet-deep) ${share}%)`;
    const bottom = height - pad;
    return { points: `${x},${bottom} ${x + barWidth},${bottom} ${x + barWidth + run},${pad} ${x + run},${pad}`, fill };
  });
  return (
    <svg className={["bs-rhythm", `bs-surface--${surface}`, className].filter(Boolean).join(" ")} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      <rect width={width} height={height} className="bs-rhythm__ground" />
      {bars.map((bar) => <polygon key={bar.points} points={bar.points} style={{ fill: bar.fill }} />)}
    </svg>
  );
}

export function RhythmExamples() {
  return (
    <ul className="bs-grid bs-grid--3 bs-rhythms">
      <li><Figure caption={copy.variants.four}><Rhythm count={4} surface="midnight" /></Figure></li>
      <li><Figure caption={copy.variants.six}><Rhythm count={6} surface="softLilac" barWidth={20} gap={18} /></Figure></li>
      <li><Figure caption={copy.variants.divider}><Rhythm count={3} surface="violet" height={120} barWidth={28} gap={22} className="bs-rhythm--divider" /></Figure></li>
    </ul>
  );
}
