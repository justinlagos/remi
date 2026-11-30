"use client";

import { useState } from "react";
import { brandEn } from "@/messages/brand.en";

/**
 * Pauses every demo in the motion chapter (WCAG 2.2.2: moving content that plays for more
 * than 5 seconds needs a way to pause it). Works by setting data-paused on the nearest
 * [data-motion-root]; brand.css does the rest.
 */
export function PauseDemos() {
  const [paused, setPaused] = useState(false);
  return (
    <button
      type="button"
      className="btn btn--neutral btn--sm bs-pause"
      aria-pressed={paused}
      onClick={(event) => {
        const next = !paused;
        setPaused(next);
        event.currentTarget.closest("[data-motion-root]")?.setAttribute("data-paused", String(next));
      }}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        {paused
          ? <path d="M5 3.5l7 4.5-7 4.5z" fill="currentColor" />
          : <path d="M5.5 3.5v9M10.5 3.5v9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
      </svg>
      {brandEn.nav.pause}
    </button>
  );
}
