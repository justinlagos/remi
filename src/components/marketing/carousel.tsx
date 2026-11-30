"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { mt } from "@/messages/marketing.en";
import { BrandIcon } from "./important-info";
import { useReducedMotion } from "./use-motion";

type Edges = { overflow: boolean; start: boolean; end: boolean };

/**
 * A row of cards that scrolls sideways, with previous and next buttons. It never moves on its
 * own. The row is a scroll-snap list, so it swipes on touch and snaps to a card; when it
 * overflows it takes focus, so the arrow keys scroll it. The buttons step one card at a time and
 * turn off at either end (aria-disabled, so a button keeps focus when it reaches the end); the
 * edge that has more to show fades out. When everything fits (a
 * large screen showing the cards as a grid) the buttons go and the row is an ordinary list.
 *
 * `className` is the list's own class (its layout lives with the section's CSS).
 */
export function Carousel({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  const id = useId();
  const track = useRef<HTMLUListElement>(null);
  const reduced = useReducedMotion();
  const [edges, setEdges] = useState<Edges>({ overflow: false, start: true, end: false });
  // Where a smooth step is heading, so a second press while it travels goes one card further.
  const heading = useRef<number | null>(null);

  useEffect(() => {
    const list = track.current;
    if (!list) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const max = list.scrollWidth - list.clientWidth;
      setEdges({ overflow: max > 1, start: list.scrollLeft <= 1, end: list.scrollLeft >= max - 1 });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const arrived = () => { heading.current = null; };
    measure();
    list.addEventListener("scroll", schedule, { passive: true });
    list.addEventListener("scrollend", arrived);
    const observer = new ResizeObserver(schedule);
    observer.observe(list);
    return () => {
      list.removeEventListener("scroll", schedule);
      list.removeEventListener("scrollend", arrived);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  /** Brings the next card (or the previous one) to the row's snap edge. */
  const step = (direction: 1 | -1) => {
    const list = track.current;
    if (!list) return;
    const inset = parseFloat(getComputedStyle(list).scrollPaddingInlineStart) || 0;
    const here = heading.current ?? list.scrollLeft;
    // The track is positioned (marketing.css), so each card's offsetLeft is measured from it.
    const lefts = Array.from(list.children, (child) => (child as HTMLElement).offsetLeft - inset);
    const target = direction > 0 ? lefts.find((left) => left > here + 2) : [...lefts].reverse().find((left) => left < here - 2);
    const max = list.scrollWidth - list.clientWidth;
    const left = Math.min(max, Math.max(0, target ?? (direction > 0 ? max : 0)));
    heading.current = reduced ? null : left;
    list.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <div className="mkt-carousel" data-overflow={edges.overflow || undefined} data-fade-start={(edges.overflow && !edges.start) || undefined}
      data-fade-end={(edges.overflow && !edges.end) || undefined}>
      <ul ref={track} id={id} className={["mkt-carousel__track", className].join(" ")} aria-label={label} tabIndex={edges.overflow ? 0 : undefined}>
        {children}
      </ul>
      {edges.overflow && (
        <div className="mkt-carousel__controls">
          <button type="button" className="mkt-carousel__button" data-direction="previous" aria-controls={id} aria-label={mt("carousel.previous")}
            aria-disabled={edges.start} onClick={() => { if (!edges.start) step(-1); }}>
            <BrandIcon name="arrow" />
          </button>
          <button type="button" className="mkt-carousel__button" aria-controls={id} aria-label={mt("carousel.next")}
            aria-disabled={edges.end} onClick={() => { if (!edges.end) step(1); }}>
            <BrandIcon name="arrow" />
          </button>
        </div>
      )}
    </div>
  );
}
