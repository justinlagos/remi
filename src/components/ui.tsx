"use client";

import Link from "next/link";
import { useState, type ComponentProps, type ReactNode } from "react";
import { groupAmount, parseAmountInput } from "@/lib/amount-input";
import type { ActivityStatus } from "@/lib/api/types";
import { currencyName, initials } from "@/lib/format";
import { t, type MessageKey } from "@/messages/en";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./primitives/select";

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
  ButtonLook & ComponentProps<"button"> & { loading?: boolean }) {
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

export function ButtonLink({ href, children, className, prefetch, ...look }: ButtonLook & { href: string; children: ReactNode; className?: string; prefetch?: boolean }) {
  return <Link href={href} prefetch={prefetch} className={[buttonClass(look), className].filter(Boolean).join(" ")}>{children}</Link>;
}

export function Avatar({ name, size, accent }: { name: string; size?: "sm" | "lg"; accent?: boolean }) {
  return <span aria-hidden="true" className={["avatar", size && `avatar--${size}`, accent && "avatar--accent"].filter(Boolean).join(" ")}>{initials(name)}</span>;
}

/** Currency marker. Swap for flag artwork once the brand supplies it. */
export function CurrencyMark({ code }: { code: string }) {
  return <span aria-hidden="true" className="avatar avatar--accent avatar--code">{code}</span>;
}

/** The tone of each transfer state: done, moving, waiting on someone, stopped, or ended without money moving on. */
export const STATUS_TONE: Record<ActivityStatus, "done" | "progress" | "attention" | "failed" | "neutral"> = {
  CREATED: "progress", AWAITING_PAYMENT: "attention", PAID_IN: "progress", CONVERTING: "progress", SETTLING: "progress",
  PAYING_OUT: "progress", COMPLETED: "done", FAILED: "failed", REFUNDED: "neutral", UNDER_REVIEW: "attention", CANCELLED: "neutral",
};

/** A dot and a label (brand component sheet). The colour is never the only signal. */
export function StatusBadge({ status }: { status: ActivityStatus }) {
  return <span className="status" data-status={status} data-tone={STATUS_TONE[status]}><span className="status__label">{t(`status.${status}` as MessageKey)}</span></span>;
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
  logout: "M15 16.5l4.5-4.5L15 7.5M19.5 12H9M12 20H5.5a1.5 1.5 0 01-1.5-1.5v-13A1.5 1.5 0 015.5 4H12",
  copy: "M9 9h9.5a1.5 1.5 0 011.5 1.5V19a1.5 1.5 0 01-1.5 1.5H10A1.5 1.5 0 018.5 19V9.5M5 15V5.5A1.5 1.5 0 016.5 4H15",
  search: "M10.5 17.5a7 7 0 100-14 7 7 0 000 14zM20 20l-4.5-4.5",
  check: "M5 12.5l4.5 4.5L19 7.5",
  card: "M3.5 6.5A1.5 1.5 0 015 5h14a1.5 1.5 0 011.5 1.5v11A1.5 1.5 0 0119 19H5a1.5 1.5 0 01-1.5-1.5zM3.5 10h17",
  bank: "M3 9.5L12 4l9 5.5M4.5 10v8M9.5 10v8M14.5 10v8M19.5 10v8M3 20.5h18",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7.5V12l3 2",
  lock: "M7.5 11V8a4.5 4.5 0 019 0v3M6 11h12a1.5 1.5 0 011.5 1.5v7A1.5 1.5 0 0118 21H6a1.5 1.5 0 01-1.5-1.5v-7A1.5 1.5 0 016 11z",
  erase: "M9 5h10.5A1.5 1.5 0 0121 6.5v11a1.5 1.5 0 01-1.5 1.5H9l-6-7zM12 9.5l5 5M17 9.5l-5 5",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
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
 * The brand's amount field: label above, a large tabular figure, error text below. When the field
 * is too narrow for the figure and the currency side by side (a 320 px phone), the currency moves
 * up beside the label and the figure takes the full width (base.css).
 * The class names (`money`, `money__amount`, `money__currency`) are shared with the
 * marketing calculator, which restyles them in marketing.css.
 *
 * The figure is shown with thousands separators ("198,500.00") whenever it is not being typed in,
 * and anything typed or pasted is read back into a plain amount for `onValue` ("1,500" gives
 * "1500"). Nothing is rounded or calculated here: the value is what the user typed or what the
 * backend returned.
 */
export function MoneyInput(props: {
  id: string; label: string; value: string; currency: string; currencies?: string[];
  onValue?: (value: string) => void; onCurrency?: (currency: string) => void; error?: string;
  /** True while this side's figure is being worked out by the backend: no "0.00" placeholder, which reads like a result. */
  busy?: boolean;
}) {
  const { id, label, value, currency, currencies, onValue, onCurrency, error, busy } = props;
  // What the user is typing, exactly as typed, while the field has focus.
  const [draft, setDraft] = useState<string | null>(null);
  const errorId = `${id}-error`;
  const currencyId = `${id}-currency`;
  const editable = onValue != null;
  // A fixed currency is part of the field's description; a chosen one is its own control.
  const describedBy = [!onCurrency && currencyId, error && errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="money" data-invalid={error ? "true" : undefined} data-busy={busy ? "true" : undefined}>
      <div className="money__row">
        <label className="money__label" htmlFor={id}>{label}</label>
        <span className="money__figure">
          <input id={id} className="money__amount" inputMode="decimal" autoComplete="off" placeholder={busy ? "" : "0.00"}
            value={draft ?? groupAmount(value)} readOnly={!editable}
            aria-busy={busy ? true : undefined} aria-invalid={error ? true : undefined} aria-describedby={describedBy}
            onFocus={() => { if (editable) setDraft(groupAmount(value)); }}
            onBlur={() => setDraft(null)}
            onChange={(event) => {
              const amount = parseAmountInput(event.target.value);
              if (amount === null) return;
              setDraft(event.target.value);
              onValue?.(amount);
            }} />
        </span>
        <CurrencyPicker id={currencyId} label={label} currency={currency} currencies={currencies} onCurrency={onCurrency} />
      </div>
      {error && (
        <p className="field__error money__error" id={errorId} role="alert">
          <ErrorMark /><span><span className="sr-only">{t("field.errorPrefix")} </span>{error}</span>
        </p>
      )}
    </div>
  );
}

/**
 * The currency beside an amount: a select when it can be changed, otherwise the same pill
 * without a chevron. The list shows each code with its name; the pill shows the code.
 */
export function CurrencyPicker({ id, label, currency, currencies, onCurrency }: {
  id: string; label: string; currency: string; currencies?: string[]; onCurrency?: (currency: string) => void;
}) {
  if (!onCurrency) {
    return <span id={id} className="currency-pill money__currency" data-fixed="true">{currency}</span>;
  }
  const options = currencies?.length ? currencies : [currency];
  return (
    <Select value={currency} onValueChange={onCurrency}>
      <SelectTrigger id={id} className="currency-pill money__currency" aria-label={t("field.currencyOf", { label })}>
        {/* Shown directly, so the pill is right before the list has ever been opened. */}
        <SelectValue>{currency}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end" className="currency-list">
        {options.map((code) => <SelectItem key={code} value={code} description={currencyName(code)}>{code}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/*
 * The brand's directional rhythm: four equal bars on the R's 50 degree diagonal, leaning up and
 * to the right, light to deep. Drawn as one SVG so its shape is exact (a skewed box is far wider
 * than the bar it draws, which also misleads contrast checks about what sits behind nearby text).
 */
const RHYTHM_HEIGHT = 100;
const RHYTHM_SLANT = RHYTHM_HEIGHT / Math.tan((50 * Math.PI) / 180);
const RHYTHM_BAR = 8;
const RHYTHM_GAP = 3.5;
const RHYTHM_CORNER = 1.2;
const RHYTHM_WIDTH = 4 * RHYTHM_BAR + 3 * RHYTHM_GAP + RHYTHM_SLANT;
const rhythmBar = (index: number) => {
  const left = index * (RHYTHM_BAR + RHYTHM_GAP) + RHYTHM_CORNER;
  const right = left + RHYTHM_BAR - 2 * RHYTHM_CORNER;
  const [top, bottom] = [RHYTHM_CORNER, RHYTHM_HEIGHT - RHYTHM_CORNER];
  const slant = RHYTHM_SLANT - (2 * RHYTHM_CORNER) / Math.tan((50 * Math.PI) / 180);
  const round = (value: number) => Math.round(value * 100) / 100;
  return [[left, bottom], [right, bottom], [right + slant, top], [left + slant, top]].map(([x, y]) => `${round(x!)},${round(y!)}`).join(" ");
};

export function Rhythm({ className }: { className?: string }) {
  return (
    <svg className={["rhythm", className].filter(Boolean).join(" ")} viewBox={`0 0 ${Math.round(RHYTHM_WIDTH * 100) / 100} ${RHYTHM_HEIGHT}`} aria-hidden="true" focusable="false">
      {[0, 1, 2, 3].map((index) => (
        <polygon key={index} className={`rhythm__bar rhythm__bar--${index + 1}`} points={rhythmBar(index)} strokeWidth={RHYTHM_CORNER * 2} strokeLinejoin="round" />
      ))}
    </svg>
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
