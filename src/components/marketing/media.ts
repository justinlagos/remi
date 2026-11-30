import plates from "../../../public/media/phone-plates.json";
import type { MarketingKey } from "@/messages/marketing.en";
import type { Quad } from "./homography";

/**
 * Every image and video on the marketing site, in one place.
 *
 * status "placeholder-generated": AI-generated stand-ins. They must be replaced with commissioned
 * photography before launch, following the art direction on page 13 of the brand standards
 * (observed, not staged; natural light; intentional copy space). docs/CONTENT-TODO.md lists each one
 * and where it appears; a unit test keeps the two in step.
 */

export type MediaStatus = "placeholder-generated" | "commissioned";

export type ImageAsset = {
  kind: "image";
  src: string;
  width: number;
  height: number;
  /** A smaller copy of the same frame, for srcset. */
  small?: { src: string; width: number; height: number };
  alt: MarketingKey;
  status: MediaStatus;
  /** Where it appears, for the content list. */
  usedOn: string[];
  /** The point to keep in frame when the photo is cropped to fill (CSS object-position). */
  focus?: string;
};

export type VideoFile = { src: string; type: "video/webm" | "video/mp4" };

export type VideoAsset = {
  kind: "video";
  /**
   * One entry per size, largest first; the player picks a size by screen width and pixel density.
   * Each size has a WebM (VP9) and an MP4 (H.264) file: the browser plays the first it supports.
   */
  sources: { width: number; height: number; files: VideoFile[] }[];
  poster: ImageAsset;
  durationSeconds: number;
  status: MediaStatus;
  usedOn: string[];
};

const image = (name: string, width: number, height: number, alt: MarketingKey, usedOn: string[], small = true): ImageAsset => ({
  kind: "image",
  src: `/media/${name}.webp`,
  width,
  height,
  ...(small ? { small: { src: `/media/${name}-900.webp`, width: 900, height: Math.round((900 * height) / width) } } : {}),
  alt,
  status: "placeholder-generated",
  usedOn,
});

const clip = (name: string, width: number, height: number) => ({
  width,
  height,
  files: [{ src: `/media/${name}.webm`, type: "video/webm" as const }, { src: `/media/${name}.mp4`, type: "video/mp4" as const }],
});

export const MEDIA = {
  heroPoster: image("hero-poster", 1920, 1080, "media.hero.alt", ["/ hero, 900px and wider (the framed panel, first frame of the hero video)"], false),
  heroKitchen: { ...image("hero-kitchen", 2400, 1357, "media.hero.alt", ["Not shown. Source still for the hero video, whose first frame (hero-poster) is used instead"]), small: { src: "/media/hero-kitchen-900.webp", width: 900, height: 509 } },
  heroPortrait: image("hero-kitchen-portrait", 1080, 1350, "media.hero.alt", ["/ hero, below 900px (the framed panel under the quote card)"], false),
  recipientPoster: image("recipient-poster", 1920, 1080, "media.recipientVeranda.alt", ["/ the UK to Nigeria band (poster of the veranda video)"], false),
  recipientVeranda: { ...image("recipient-veranda", 2000, 1131, "media.recipientVeranda.alt", ["/about header"]), small: { src: "/media/recipient-veranda-900.webp", width: 900, height: 509 }, focus: "22% 40%" },
  senderBus: image("sender-bus", 1400, 1750, "media.senderBus.alt", ["/ the UK to Nigeria band, sender side"]),
  familySofa: image("family-sofa", 1400, 1750, "media.familySofa.alt", ["Not shown since the landing page rebuild; kept for a later page"]),
  detailTable: { ...image("detail-table", 1800, 1195, "media.detailTable.alt", ["/pricing header"]), small: { src: "/media/detail-table-900.webp", width: 900, height: 598 }, focus: "40% 30%" },
  marketTrader: { ...image("market-trader", 1800, 1195, "media.marketTrader.alt", ["Not shown since the landing page rebuild; kept for a later page"]), small: { src: "/media/market-trader-900.webp", width: 900, height: 598 } },
  senderBridge: { ...image("sender-bridge", 2000, 1328, "media.senderBridge.alt", ["/send-money header"]), small: { src: "/media/sender-bridge-900.webp", width: 900, height: 598 }, focus: "18% 45%" },
  senderKitchenEvening: { ...image("sender-kitchen-evening", 1800, 1195, "media.senderKitchenEvening.alt", ["/help header"]), small: { src: "/media/sender-kitchen-evening-900.webp", width: 900, height: 598 }, focus: "34% 40%" },
  phoneViolet: image("phone-violet", 1200, 1500, "media.phoneViolet.alt", ["/ product story, steps 1 and 2"], false),
  phoneMidnight: image("phone-midnight", 1200, 1500, "media.phoneMidnight.alt", ["/ product story, steps 3 and 4"], false),
} satisfies Record<string, ImageAsset>;

export const VIDEO = {
  hero: {
    kind: "video",
    sources: [clip("hero-1080", 1920, 1080), clip("hero-720", 1280, 720)],
    poster: MEDIA.heroPoster,
    durationSeconds: 7,
    status: "placeholder-generated",
    usedOn: ["/ hero, 900px and wider (the framed panel, seamless 7 second loop)"],
  },
  recipient: {
    kind: "video",
    sources: [clip("recipient-1080", 1920, 1080), clip("recipient-720", 1280, 720)],
    poster: MEDIA.recipientPoster,
    durationSeconds: 8,
    status: "placeholder-generated",
    usedOn: ["/ the UK to Nigeria band, recipient side"],
  },
} satisfies Record<string, VideoAsset>;

/** A phone plate: the photograph, and where its transparent screen sits, in percent of the image. */
export type PlateAsset = { image: ImageAsset; quad: Quad };

export const PLATES = {
  violet: { image: MEDIA.phoneViolet, quad: plates["phone-violet"].screenQuadPercent as unknown as Quad },
  midnight: { image: MEDIA.phoneMidnight, quad: plates["phone-midnight"].screenQuadPercent as unknown as Quad },
} satisfies Record<string, PlateAsset>;

/** srcset for an image with a smaller copy. */
export function srcSetFor(asset: ImageAsset): string | undefined {
  return asset.small ? `${asset.small.src} ${asset.small.width}w, ${asset.src} ${asset.width}w` : undefined;
}

/** Every file the manifest points at, for the content list and the file check. */
export function allMediaFiles(): { src: string; status: MediaStatus; usedOn: string[] }[] {
  const images = Object.values(MEDIA).flatMap((asset) => [asset, ...(asset.small ? [{ ...asset, src: asset.small.src }] : [])]);
  const videos = Object.values(VIDEO).flatMap((video) => video.sources.flatMap((source) => source.files.map((file) => ({ src: file.src, status: video.status, usedOn: video.usedOn }))));
  return [...images.map(({ src, status, usedOn }) => ({ src, status, usedOn })), ...videos];
}
