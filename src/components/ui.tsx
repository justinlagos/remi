"use client";

import Link from "next/link";
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { ActivityStatus } from "@/lib/api/types";
import { initials } from "@/lib/format";
import { t, type MessageKey } from "@/messages/en";

type Variant = "primary" | "secondary" | "neutral" | "negative" | "negative-soft";
type ButtonLook = { variant?: Variant; size?: "sm" | "md"; block?: boolean };

const buttonClass = ({ variant = "primary", size = "md", block }: ButtonLook) =>
  ["btn", `btn--${variant}`, size === "sm" && "btn--sm", block && "btn--block"].filter(Boolean).join(" ");

/**
 * A pill button. States: hover, focus, pressed and disabled come from CSS. `loading` shows a
 * spinner, sets aria-busy and ignores presses while keeping focus on the button (a disabled
 * button would drop focus), so a keyboard user stays where they were.
 */
export function Button({ variant, size, block, className, loading, onClick, children, ...props }:
  ButtonLook & ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button type="button" {...props} className={[buttonClass({ variant, size, block }), className].filter(Boolean).join(" ")}
      aria-busy={loading || undefined} aria-disabled={loading || props["aria-disabled"] || undefined}
      onClick={(event) => {
        // Cancelling the click also cancels a form submit, including one started with Enter.
        if (loading) { event.preventDefault(); return; }
        onClick?.(event);
      }}>
      {loading && <span className="btn__spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function ButtonLink({ href, children, className, ...look }: ButtonLook & { href: string; children: ReactNode; className?: string }) {
  return <Link href={href} className={[buttonClass(look), className].filter(Boolean).join(" ")}>{children}</Link>;
}

export function Avatar({ name, size, accent }: { name: string; size?: "sm" | "lg"; accent?: boolean }) {
  return <span aria-hidden="true" className={["avatar", size && `avatar--${size}`, accent && "avatar--accent"].filter(Boolean).join(" ")}>{initials(name)}</span>;
}

/** Currency marker. Swap for flag artwork once the brand supplies it. */
export function CurrencyMark({ code }: { code: string }) {
  return <span aria-hidden="true" className="avatar avatar--accent avatar--code">{code}</span>;
}

/** A dot and a label (brand component sheet). The colour is never the only signal. */
export function StatusBadge({ status }: { status: ActivityStatus }) {
  return <span className="status" data-status={status}>{t(`status.${status}` as MessageKey)}</span>;
}

export function Chevron() {
  return (
    <svg className="chevron" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const ICONS = {
  home: "M3 10.5L12 3l9 7.5V21h-6v-6H9v6H3z",
  list: "M4 6h16M4 12h16M4 18h16",
  people: "M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 19v-1a4 4 0 00-3-3.87M15.5 3.13a3.5 3.5 0 010 6.74",
  send: "M12 19V5M5 12l7-7 7 7",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M6 6l12 12M18 6L6 18",
  back: "M19 12H5M11 6l-6 6 6 6",
  plus: "M12 5v14M5 12h14",
  // Money out travels up and to the right, money in comes back down and to the left.
  out: "M7 17L17 7M9 7h8v8",
  in: "M17 7L7 17M15 17H7V9",
  activity: "M3 12h4l3-8 4 16 3-8h4",
} as const;

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ErrorMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="M8 4.5v4M8 11.25v.25" fill="none" stroke="var(--color-content-on-accent)" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ height = 56, count = 1, label = t("common.loading") }: { height?: number; count?: number; label?: string }) {
  return (
    <div className="stack" role="status" aria-label={label}>
      {Array.from({ length: count }, (_, index) => <div key={index} className="skeleton" style={{ height }} />)}
    </div>
  );
}

/** A failed load or action: what happened, the server's message and, where it helps, a retry. */
export function ErrorState({ error, onRetry, title = t("error.title") }: { error: Error; onRetry?: () => void; title?: string }) {
  return (
    <div className="notice notice--negative" role="alert">
      <svg className="notice__icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8.25 3h7.5L21 8.25v7.5L15.75 21h-7.5L3 15.75v-7.5zM12 8v4.5M12 15.75V16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="notice__body">
        <p className="bold text-primary">{title}</p>
        <p>{error.message}</p>
        {onRetry && <div><Button variant="neutral" size="sm" onClick={onRetry}>{t("common.retry")}</Button></div>}
      </div>
    </div>
  );
}

export function Modal({ open, onClose, labelledBy, children }: { open: boolean; onClose: () => void; labelledBy: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} className="modal" aria-labelledby={labelledBy} onClose={onClose}
      onClick={(event) => { if (event.target === ref.current) onClose(); }}>
      <div className="modal__inner">{children}</div>
    </dialog>
  );
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="stepper">
      {steps.map((label, index) => (
        <li key={label} data-state={index < current ? "done" : index === current ? "current" : "todo"}
          aria-current={index === current ? "step" : undefined}>{label}</li>
      ))}
    </ol>
  );
}

/**
 * The brand's amount field: label above, a large tabular figure, error text below.
 * The class names (`money`, `money__amount`, `money__currency`) are shared with the
 * marketing calculator, which restyles them in marketing.css.
 */
export function MoneyInput(props: {
  id: string; label: string; value: string; currency: string; currencies?: string[];
  onValue?: (value: string) => void; onCurrency?: (currency: string) => void; error?: string;
  /** True while this side's figure is being worked out by the backend: no "0.00" placeholder, which reads like a result. */
  busy?: boolean;
}) {
  const { id, label, value, currency, currencies, onValue, onCurrency, error, busy } = props;
  const errorId = `${id}-error`;
  return (
    <div className="money" data-invalid={error ? "true" : undefined} data-busy={busy ? "true" : undefined}>
      <label className="money__label" htmlFor={id}>{label}</label>
      <div className="money__row">
        <input id={id} className="money__amount" inputMode="decimal" autoComplete="off" placeholder={busy ? "" : "0.00"} value={value} readOnly={!onValue}
          aria-busy={busy ? true : undefined} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
          onChange={(event) => { const next = event.target.value.replace(",", "."); if (/^\d*\.?\d{0,2}$/.test(next)) onValue?.(next); }} />
        <select className="money__currency" aria-label={t("field.currencyOf", { label })} value={currency}
          disabled={!onCurrency} onChange={(event) => onCurrency?.(event.target.value)}>
          {(currencies ?? [currency]).map((code) => <option key={code} value={code}>{code}</option>)}
        </select>
      </div>
      {error && (
        <p className="field__error money__error" id={errorId} role="alert">
          <ErrorMark /><span><span className="sr-only">{t("field.errorPrefix")} </span>{error}</span>
        </p>
      )}
    </div>
  );
}

/** The check on "Transfer submitted": the mark settles, then the tick draws itself. Decorative. */
export function SuccessMark() {
  return (
    <span className="success-mark" aria-hidden="true">
      <svg width="48" height="48" viewBox="0 0 48 48">
        <path className="success-mark__check" pathLength={100} d="M13 25l7 7 15-16" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
