/**
 * Decisions behind the marketing site's motion, kept free of the DOM so they can be unit tested.
 * The hooks in use-motion.ts and the components feed them browser state. See docs/MARKETING-MOTION.md.
 */

/** What the person asked for with the play and pause control. "auto" means they have not touched it. */
export type VideoIntent = "auto" | "play" | "pause";

export type PlaybackInput = {
  intent: VideoIntent;
  /** prefers-reduced-motion: reduce */
  reducedMotion: boolean;
  /** At least part of the video is on screen. */
  inView: boolean;
  /** The tab is visible. */
  pageVisible: boolean;
  /** The browser asks to save data. Treated like reduced motion: no autoplay, play on request. */
  saveData?: boolean;
};

/**
 * Whether an ambient video should be playing now.
 * Off screen or in a hidden tab it never plays. A pause from the person always wins. A play from
 * the person is honoured even with reduced motion, because they chose it. Otherwise it autoplays
 * only when motion is welcome and data is not being saved.
 */
export function shouldPlay({ intent, reducedMotion, inView, pageVisible, saveData = false }: PlaybackInput): boolean {
  if (!inView || !pageVisible) return false;
  if (intent === "pause") return false;
  if (intent === "play") return true;
  return !reducedMotion && !saveData;
}

/** The next intent after the person presses the control while the video is, or is not, playing. */
export function toggleIntent(playing: boolean): VideoIntent {
  return playing ? "pause" : "play";
}

/**
 * The story step to show. `overlaps` maps a step's index to how many pixels of it sit inside the
 * band across the middle of the viewport. The step with the most wins; a tie keeps the current
 * step, so the screen does not flicker when two steps touch the band at once.
 */
export function pickActiveStep(current: number, overlaps: ReadonlyMap<number, number>): number {
  let best = current;
  let bestOverlap = overlaps.get(current) ?? 0;
  for (const [index, overlap] of overlaps) {
    if (overlap > bestOverlap) {
      best = index;
      bestOverlap = overlap;
    }
  }
  return bestOverlap > 0 ? best : current;
}

/** The two acts of the product story: the violet plate, then the midnight plate. */
export type Plate = "violet" | "midnight";

/** Which plate a step uses. The first half of the steps are violet, the rest midnight. */
export function plateForStep(index: number, count: number): Plate {
  return index < Math.ceil(count / 2) ? "violet" : "midnight";
}


/** The R's diagonal, as --brand-angle in tokens.css. Entrances travel up and to the right along it. */
export const BRAND_ANGLE_DEG = 50;
/** --ease-out from tokens.css, for Motion. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** An offset that starts `distance` px back along the diagonal (down and to the left of its place). */
export function alongDiagonal(distance: number): { x: number; y: number } {
  const rad = (BRAND_ANGLE_DEG * Math.PI) / 180;
  return { x: -distance * Math.cos(rad), y: distance * Math.sin(rad) };
}

export type VideoSize = { width: number; height: number };

/**
 * The smallest clip that fills the area it covers without visible upscaling. The video is
 * cropped to cover its box (object-fit: cover), so a box taller than the clip's aspect needs a
 * wider clip than the box itself. Allows 10 per cent of upscaling, which is not visible on
 * soft, moving footage. Falls back to the largest clip.
 */
export function pickVideoSource<T extends VideoSize>(sources: readonly T[], box: VideoSize, pixelRatio = 1): T {
  const ascending = [...sources].sort((a, b) => a.width - b.width);
  const largest = ascending[ascending.length - 1]!;
  const aspect = largest.width / largest.height;
  const needed = Math.max(box.width, box.height * aspect) * Math.max(1, pixelRatio);
  return ascending.find((source) => source.width >= needed * 0.9) ?? largest;
}
