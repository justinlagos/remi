"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ErrorState } from "@/components/ui";
import { t } from "@/messages/en";

/** A card in the thread: a white panel on the app background, with an optional title. */
export function CardFrame({ title, titleId, children, className, label }: {
  title?: ReactNode; titleId?: string; children: ReactNode; className?: string; label?: string;
}) {
  return (
    <section className={["remi-card", className].filter(Boolean).join(" ")}
      aria-labelledby={title && titleId ? titleId : undefined} aria-label={!title ? label : undefined}>
      {title && <h3 className="remi-card__title" id={titleId}>{title}</h3>}
      {children}
    </section>
  );
}

/** Loading placeholder shaped like the card that is coming: a title bar and a few lines. */
/**
 * A card's loading block. `size` reserves the loaded card's height (measured at 390 and 1440 px),
 * so the conversation does not jump when the card's data arrives.
 */
export function CardSkeleton({ label, lines = 3, size }: { label: string; lines?: number; size?: "slip" | "receipt" }) {
  return (
    <div className="remi-card remi-card--loading" data-size={size} role="status" aria-label={label}>
      <span className="skeleton remi-skeleton__title" />
      {Array.from({ length: lines }, (_, index) => <span key={index} className="skeleton remi-skeleton__line" />)}
    </div>
  );
}

export function CardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="remi-card remi-card--error">
      <ErrorState title={t("remi.card.failed")} error={error} onRetry={onRetry} />
    </div>
  );
}

/** Rows of label and figure, as on a slip. Figures come from the platform as they are. */
export function Figures({ rows }: { rows: { label: string; value: ReactNode; strong?: boolean }[] }) {
  return (
    <dl className="remi-figures">
      {rows.map((row) => (
        <div key={row.label} className={row.strong ? "remi-figures__row remi-figures__row--strong" : "remi-figures__row"}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Seconds left until `iso`, ticking once a second; 0 once it has passed. */
export function useSecondsLeft(iso: string | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!iso) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [iso]);
  if (!iso) return 0;
  return Math.max(0, Math.ceil((Date.parse(iso) - now) / 1000));
}

export function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}
