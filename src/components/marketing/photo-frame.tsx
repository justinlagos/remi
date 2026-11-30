import type { CSSProperties, ReactNode } from "react";
import { MediaImage } from "./media-image";
import type { ImageAsset } from "./media";
import { Reveal } from "./reveal";

/**
 * A photograph in its own aspect-ratio box (no layout shift), revealed along the 50 degree
 * diagonal as it enters the viewport, with a slow parallax drift on large screens. `children`
 * is laid over the photo (the people section uses it for a video).
 */
export function PhotoFrame({ asset, caption, sizes, className, children }: {
  asset: ImageAsset; caption?: string; sizes: string; className?: string; children?: ReactNode;
}) {
  const style = { "--ratio": `${asset.width} / ${asset.height}`, "--hw": asset.height / asset.width } as CSSProperties;
  return (
    <figure className={["mkt-frame", className].filter(Boolean).join(" ")} style={style}>
      <Reveal className="mkt-frame__media">
        <MediaImage asset={asset} sizes={sizes} className="mkt-frame__img" />
        {children}
      </Reveal>
      {caption && <figcaption className="mkt-frame__caption">{caption}</figcaption>}
    </figure>
  );
}
