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

export function Button({ variant, size, block, className, ...props }: ButtonLook & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={[buttonClass({ variant, size, block }), className].filter(Boolean).join(" ")} />;
}

export function ButtonLink({ href, children, ...look }: ButtonLook & { href: string; children: ReactNode }) {
  return <Link href={href} className={buttonClass(look)}>{children}</Link>;
}

export function Avatar({ name, size, accent }: { name: string; size?: "sm" | "lg"; accent?: boolean }) {
  return <span aria-hidden="true" className={["avatar", size && `avatar--${size}`, accent && "avatar--accent"].filter(Boolean).join(" ")}>{initials(name)}</span>;
}

/** Currency marker. Swap for flag artwork once the brand supplies it. */
export function CurrencyMark({ code }: { code: string }) {
  return <span aria-hidden="true" className="avatar avatar--accent avatar--code">{code}</span>;
}

export function StatusBadge({ status }: { status: ActivityStatus }) {
  return <span className={`badge badge--${status}`}>{t(`status.${status}` as MessageKey)}</span>;
}

export function Chevron() {
  return (
    <svg className="chevron" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Icon({ name }: { name: "home" | "list" | "people" | "send" | "menu" | "close" | "back" | "plus" }) {
  const paths: Record<string, string> = {
    home: "M3 10.5L12 3l9 7.5V21h-6v-6H9v6H3z",
    list: "M4 6h16M4 12h16M4 18h16",
    people: "M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 19v-1a4 4 0 00-3-3.87M15.5 3.13a3.5 3.5 0 010 6.74",
    send: "M12 19V5M5 12l7-7 7 7",
    menu: "M4 6h16M4 12h16M4 18h16",
    close: "M6 6l12 12M18 6L6 18",
    back: "M19 12H5M11 6l-6 6 6 6",
    plus: "M12 5v14M5 12h14",
  };
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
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

export function ErrorState({ error, onRetry, title = t("error.title") }: { error: Error; onRetry?: () => void; title?: string }) {
  return (
    <div className="panel stack" role="alert">
      <p className="bold text-primary">{title}</p>
      <p>{error.message}</p>
      {onRetry && <div><Button variant="neutral" size="sm" onClick={onRetry}>{t("common.retry")}</Button></div>}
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

export function MoneyInput(props: {
  id: string; label: string; value: string; currency: string; currencies?: string[];
  onValue?: (value: string) => void; onCurrency?: (currency: string) => void;
}) {
  const { id, label, value, currency, currencies, onValue, onCurrency } = props;
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <div className="money">
        <input id={id} className="money__amount" inputMode="decimal" autoComplete="off" placeholder="0.00" value={value} readOnly={!onValue}
          onChange={(event) => { const next = event.target.value.replace(",", "."); if (/^\d*\.?\d{0,2}$/.test(next)) onValue?.(next); }} />
        <select className="money__currency" aria-label={`${label} currency`} value={currency}
          disabled={!onCurrency} onChange={(event) => onCurrency?.(event.target.value)}>
          {(currencies ?? [currency]).map((code) => <option key={code} value={code}>{code}</option>)}
        </select>
      </div>
    </div>
  );
}
