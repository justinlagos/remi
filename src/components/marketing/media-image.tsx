import { mt } from "@/messages/marketing.en";
import { srcSetFor, type ImageAsset } from "./media";

type Props = {
  asset: ImageAsset;
  /** The sizes attribute: how wide the image is shown at each breakpoint. */
  sizes: string;
  className?: string;
  /** Above the fold: load at once with high priority. Everything else lazy loads. */
  priority?: boolean;
  /** Art direction: a different crop below `portraitBelow` pixels wide. */
  portrait?: ImageAsset;
  portraitBelow?: number;
  /** Decorative uses (the same picture is described elsewhere) pass true. */
  decorative?: boolean;
};

/**
 * A responsive photograph. Always carries width and height so the browser reserves its box
 * before it loads (no layout shift). Uses a plain img: the files are already sized WebP.
 */
export function MediaImage({ asset, sizes, className, priority = false, portrait, portraitBelow = 700, decorative = false }: Props) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP with srcset; next/image would re-encode it
    <img
      src={asset.src}
      srcSet={srcSetFor(asset)}
      sizes={sizes}
      width={asset.width}
      height={asset.height}
      alt={decorative ? "" : mt(asset.alt)}
      className={className}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      fetchPriority={priority ? "high" : undefined}
      style={asset.focus ? { objectPosition: asset.focus } : undefined}
      draggable={false}
    />
  );
  if (!portrait) return img;
  return (
    <picture>
      <source media={`(max-width: ${portraitBelow - 0.02}px)`} srcSet={srcSetFor(portrait) ?? portrait.src} sizes="100vw" width={portrait.width} height={portrait.height} />
      {img}
    </picture>
  );
}
