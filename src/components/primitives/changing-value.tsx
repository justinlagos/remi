"use client";

import { useState, type ReactNode } from "react";

/**
 * A figure that can change in place (a new quote, a refreshed rate). When its value changes, it
 * shows the new value at once and marks it with a short Soft Lilac wash, so the eye finds what
 * moved. Nothing counts up or slides: money is never shown as an in-between value. The first
 * value is simply drawn, and with reduced motion there is no wash (base.css).
 */
export function ChangingValue({ value, children }: { value: string; children?: ReactNode }) {
  const [seen, setSeen] = useState({ value, changes: 0 });
  if (seen.value !== value) setSeen({ value, changes: seen.changes + 1 });
  return <span key={seen.changes} className="changing-value" data-changed={seen.changes > 0 || undefined}>{children ?? value}</span>;
}
