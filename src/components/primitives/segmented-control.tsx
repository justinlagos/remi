"use client";

import { LayoutGroup } from "motion/react";
import * as m from "motion/react-m";
import { ToggleGroup } from "radix-ui";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useStill } from "./motion";
import { DURATION, EASE } from "./motion-tokens";
import { cx } from "./use-open-state";

export type SegmentOption<T extends string> = { value: T; label: string };

/**
 * One choice from a few, on Radix ToggleGroup (single): a radio group, arrow keys move between
 * options, and one option is always chosen. The active marker slides to the new option.
 *
 * `variant="chips"` lays the options in one row that scrolls sideways when it does not fit, with
 * snap points and a fade on the edge that has more options behind it.
 */
export function SegmentedControl<T extends string>({ label, value, onValueChange, options, variant = "segmented", className }: {
  label: string; value: T; onValueChange: (value: T) => void; options: SegmentOption<T>[];
  variant?: "segmented" | "chips"; className?: string;
}) {
  const id = useId();
  const still = useStill();
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const measure = useCallback(() => {
    const element = scroller.current;
    if (!element) return;
    const max = element.scrollWidth - element.clientWidth;
    setEdges({ start: element.scrollLeft > 1, end: element.scrollLeft < max - 1 });
  }, []);

  useEffect(() => {
    const element = scroller.current;
    if (!element || variant !== "chips") return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [measure, variant]);

  /** Keep the chosen option fully in view in a scrolling row. */
  function reveal(target: HTMLElement) {
    const element = scroller.current;
    if (!element || variant !== "chips") return;
    const box = target.getBoundingClientRect();
    const frame = element.getBoundingClientRect();
    const gutter = 24;
    if (box.left < frame.left + gutter) element.scrollBy({ left: box.left - frame.left - gutter, behavior: "smooth" });
    else if (box.right > frame.right - gutter) element.scrollBy({ left: box.right - frame.right + gutter, behavior: "smooth" });
  }

  return (
    <div className={cx("segmented", `segmented--${variant}`, className)} data-fade-start={edges.start || undefined} data-fade-end={edges.end || undefined}>
      <LayoutGroup id={id}>
        <ToggleGroup.Root type="single" aria-label={label} value={value} className="segmented__list" ref={scroller}
          onScroll={variant === "chips" ? measure : undefined}
          // A single toggle group lets the active option be pressed off; here one is always chosen.
          onValueChange={(next) => { if (next) onValueChange(next as T); }}>
          {options.map((option) => {
            const active = option.value === value;
            return (
              <ToggleGroup.Item key={option.value} value={option.value} className="segmented__item"
                onFocus={(event) => reveal(event.currentTarget)}>
                {/* Under reduced motion the marker is drawn on the chosen option, with no layout animation. */}
                {active && (still
                  ? <span className="segmented__indicator" aria-hidden="true" />
                  : <m.span layoutId="indicator" className="segmented__indicator" aria-hidden="true" transition={{ duration: DURATION.base, ease: EASE.out }} />)}
                <span className="segmented__label">{option.label}</span>
              </ToggleGroup.Item>
            );
          })}
        </ToggleGroup.Root>
      </LayoutGroup>
    </div>
  );
}
