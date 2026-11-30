"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { LogoSymbol } from "@/components/logo";
import { quadToPolygon, screenTransform } from "./homography";
import type { PlateAsset } from "./media";

type Props = {
  plate: PlateAsset;
  /** What the screen shows, for assistive technology. The drawing inside is presentational. */
  label: string;
  /**
   * One or more screens. Only the one marked data-active shows; the rest wait to cross-fade in.
   * Without any, the glass shows the R symbol on Soft Lilac (the menu's featured card).
   */
  children?: ReactNode;
  className?: string;
};

/**
 * A photographed phone with a live HTML screen under its transparent glass.
 *
 * The screen layer is drawn at its design size (--mkt-screen-width by --mkt-screen-height) and
 * fitted to the four corners of the glass with a matrix3d homography, recomputed whenever the
 * plate is resized. Before that runs (or with JavaScript off) a quad-shaped backdrop with the R
 * symbol fills the glass, clipped to the same corners, so the phone never looks empty.
 */
export function PhonePlate({ plate, label, children, className }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);

  // A screen floating without its phone looks broken: hold the whole plate back until the
  // photograph has loaded. Only set from JavaScript, so without it the plate simply shows.
  useEffect(() => {
    const box = frame.current;
    const img = photo.current;
    if (!box || !img || img.complete) return;
    box.dataset.loading = "true";
    const done = () => { delete box.dataset.loading; };
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
    return () => { img.removeEventListener("load", done); img.removeEventListener("error", done); };
  }, []);

  // The Midnight plate waits behind a clip-path until the story's wipe, and the browser's lazy
  // loader never fetches an image that is clipped away. Load it once the stage is near instead.
  useEffect(() => {
    const box = frame.current;
    const img = photo.current;
    if (!box || !img || img.complete) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      img.loading = "eager";
      observer.disconnect();
    }, { rootMargin: "25% 0px" });
    observer.observe(box.closest(".mkt-story__stage") ?? box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const box = frame.current;
    const layer = screen.current;
    if (!box || !layer) return;
    const fit = (width: number, height: number) => {
      if (!(width > 0 && height > 0)) return;
      layer.style.transform = screenTransform({ width: layer.offsetWidth, height: layer.offsetHeight }, plate.quad, width, height);
      layer.dataset.ready = "true";
    };
    const observer = new ResizeObserver(([entry]) => {
      if (entry) fit(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [plate.quad]);

  const { image, quad } = plate;
  const corners = [quad.tl, quad.tr, quad.br, quad.bl];
  const centre = { "--cx": `${corners.reduce((sum, [x]) => sum + x, 0) / 4}%`, "--cy": `${corners.reduce((sum, [, y]) => sum + y, 0) / 4}%` } as CSSProperties;
  return (
    <div ref={frame} className={["mkt-phone", className].filter(Boolean).join(" ")} role="img" aria-label={label}>
      <div className="mkt-phone__backdrop" style={{ clipPath: quadToPolygon(quad), ...centre }}>
        <LogoSymbol decorative size={48} colour="violet" className="mkt-phone__splash" />
      </div>
      {children && <div ref={screen} className="mkt-phone__screen">{children}</div>}
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP with alpha; the screen shows through it */}
      <img ref={photo} className="mkt-phone__plate" src={image.src} width={image.width} height={image.height} alt="" loading="lazy" decoding="async" draggable={false} />
    </div>
  );
}
