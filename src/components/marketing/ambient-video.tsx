"use client";

import { useEffect, useRef, useState } from "react";
import { mt, type MarketingKey } from "@/messages/marketing.en";
import type { VideoAsset } from "./media";
import { shouldPlay, toggleIntent, type VideoIntent } from "./motion";
import { useInView, useMediaQuery, usePageVisible, useReducedMotion, useSaveData } from "./use-motion";

type Props = {
  video: VideoAsset;
  /** Accessible names for the control, which say which video it is. */
  labels: { pause: MarketingKey; play: MarketingKey };
  /** The video only loads where this media query matches. Elsewhere the still underneath stays. */
  enableQuery?: string;
  className?: string;
};

/**
 * A silent, looping background video layered over its poster still (rendered by the parent, so
 * the still is the LCP element and the page works without JavaScript).
 *
 * WCAG 2.2.2: the videos run longer than five seconds, so there is always a visible pause and
 * play control with an accessible name. Muted, inline, looping, metadata preload. Pauses off
 * screen and in a hidden tab. With reduced motion or save data it does not autoplay; the poster
 * shows with a play control. The person's choice wins until they change it.
 */
export function AmbientVideo({ video, labels, enableQuery = "all", className }: Props) {
  const enabled = useMediaQuery(enableQuery, false);
  const frame = useRef<HTMLDivElement>(null);
  const element = useRef<HTMLVideoElement>(null);
  const inView = useInView(frame);
  const pageVisible = usePageVisible();
  const reducedMotion = useReducedMotion();
  const saveData = useSaveData();
  const [intent, setIntent] = useState<VideoIntent>("auto");
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const play = enabled && shouldPlay({ intent, reducedMotion, inView, pageVisible, saveData });

  useEffect(() => {
    const node = element.current;
    if (!node) return;
    if (play) {
      node.muted = true;
      // A refused play (autoplay policy) leaves the poster and the play control showing.
      node.play().catch(() => setPlaying(false));
    } else if (!node.paused) {
      node.pause();
    }
  }, [play]);

  // Largest source that is not wider than the screen needs.
  const source = typeof window === "undefined" ? null : pickSource(video, window.innerWidth * (window.devicePixelRatio || 1));

  return (
    <div ref={frame} className={["mkt-video", className].filter(Boolean).join(" ")} data-playing={playing || undefined} data-started={started || undefined}>
      {enabled && source && (
        <video
          ref={element}
          className="mkt-video__media"
          muted
          playsInline
          loop
          preload="metadata"
          poster={video.poster.src}
          width={source.width}
          height={source.height}
          aria-hidden="true"
          tabIndex={-1}
          disablePictureInPicture
          onPlaying={() => { setPlaying(true); setStarted(true); }}
          onPause={() => setPlaying(false)}
        >
          {source.files.map((file) => <source key={file.src} src={file.src} type={file.type} />)}
        </video>
      )}
      {enabled && (
        <button type="button" className="mkt-video__control" aria-label={mt(playing ? labels.pause : labels.play)}
          onClick={() => setIntent(toggleIntent(playing))}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            {playing
              ? <path d="M8 5.5v13M16 5.5v13" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              : <path d="M8.5 5.8v12.4a.6.6 0 00.9.5l9.6-6.2a.6.6 0 000-1L9.4 5.3a.6.6 0 00-.9.5z" fill="currentColor" />}
          </svg>
        </button>
      )}
    </div>
  );
}

function pickSource(video: VideoAsset, pixels: number) {
  const ascending = [...video.sources].sort((a, b) => a.width - b.width);
  return ascending.find((source) => source.width >= pixels * 0.75) ?? ascending[ascending.length - 1]!;
}
