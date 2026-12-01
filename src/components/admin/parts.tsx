"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { STATUS_TONE } from "@/components/ui";
import type { AmlStatus, ProviderCall } from "@/lib/api/admin";
import type { ActivityStatus, KycStatus } from "@/lib/api/types";
import { t, type MessageKey } from "@/messages/en";

const LOCALE = "en-GB";

/** "1 Dec 2026, 14:05". */
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** "14:05:22": provider calls and journal lines are seconds apart. */
export function formatClock(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(iso));
}

/** "United Kingdom" for "GB", or the code when the browser has no name for it. */
export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames([LOCALE], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function plural(count: number, one: MessageKey, many: MessageKey): string {
  return count === 1 ? t(one) : t(many, { count });
}

type Tone = "done" | "progress" | "attention" | "failed" | "neutral";

/** A dot and a label, as everywhere in Remi: the colour is never the only signal. */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className="status" data-tone={tone}><span className="status__label">{children}</span></span>;
}

export const statusLabel = (status: ActivityStatus) => t(`admin.status.${status}` as MessageKey);

export function TransferStatus({ status }: { status: ActivityStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{statusLabel(status)}</Badge>;
}

const AML_TONE: Record<AmlStatus, Tone> = { APPROVED: "done", REVIEW: "attention", BLOCKED: "failed", NOT_SCREENED: "neutral" };
export function AmlBadge({ status }: { status: AmlStatus }) {
  return <Badge tone={AML_TONE[status]}>{t(`admin.aml.${status}` as MessageKey)}</Badge>;
}

const KYC_TONE: Record<KycStatus, Tone> = { APPROVED: "done", IN_REVIEW: "attention", REJECTED: "failed", NOT_STARTED: "neutral" };
export function KycBadge({ status }: { status: KycStatus }) {
  return <Badge tone={KYC_TONE[status]}>{t(`admin.kyc.${status}` as MessageKey)}</Badge>;
}

const OUTCOME_TONE: Record<ProviderCall["outcome"], Tone> = { OK: "done", DECLINED: "failed", TIMEOUT: "attention", REVIEW: "attention", BLOCKED: "failed", FAILED: "failed" };
export function OutcomeBadge({ outcome }: { outcome: ProviderCall["outcome"] }) {
  return <Badge tone={OUTCOME_TONE[outcome]}>{t(`admin.outcome.${outcome}` as MessageKey)}</Badge>;
}

/**
 * Holds a table. When the table is wider than its column it scrolls sideways inside this box, which
 * then becomes a named region and a tab stop so the keyboard can scroll it too (WCAG 2.1.1).
 */
export function TableRegion({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const check = () => setScrolls(element.scrollWidth > element.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="admin-table-region" role={scrolls ? "region" : undefined} aria-label={scrolls ? t("admin.tableScroll", { label }) : undefined} tabIndex={scrolls ? 0 : undefined}>
      {children}
    </div>
  );
}

/** Placeholder rows shaped like a table that is loading. */
export function TableSkeleton({ rows = 5, label = t("common.loading") }: { rows?: number; label?: string }) {
  return (
    <div className="admin-table-skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => <span key={index} className="skeleton admin-table-skeleton__row" />)}
    </div>
  );
}

/** A titled block of a screen: an h2 and, optionally, a line under it and an action beside it. */
export function Section({ id, title, lead, action, children, className }: {
  id: string; title: string; lead?: ReactNode; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={["admin-section", className].filter(Boolean).join(" ")} aria-labelledby={id}>
      <div className="admin-section__head">
        <div className="admin-section__text">
          <h2 id={id} className="admin-section__title">{title}</h2>
          {lead && <p className="admin-section__lead">{lead}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Pretty-printed JSON when the text parses, the text as it came otherwise. */
export function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
