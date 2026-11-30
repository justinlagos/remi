"use client";

import type { ReactNode } from "react";
import { t } from "@/messages/en";

/**
 * Form controls with a label, optional help text and an inline error.
 * The control is tied to its help and error with aria-describedby, and the error is
 * announced when it appears. Validation itself lives with the screen (see lib/field-validation.ts).
 */
type FieldProps = {
  id: string;
  label: string;
  help?: string;
  error?: string;
  required?: boolean;
};

const helpId = (id: string) => `${id}-help`;
const errorId = (id: string) => `${id}-error`;
const describedBy = ({ id, help, error }: FieldProps) =>
  [help && helpId(id), error && errorId(id)].filter(Boolean).join(" ") || undefined;

function FieldFrame({ id, label, help, error, required, children }: FieldProps & { children: ReactNode }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}{!required && <span className="field__optional"> {t("field.optional")}</span>}
      </label>
      {help && <p className="field__help" id={helpId(id)}>{help}</p>}
      {children}
      {error && (
        <p className="field__error" id={errorId(id)} role="alert">
          <ErrorMark />
          <span><span className="sr-only">{t("field.errorPrefix")} </span>{error}</span>
        </p>
      )}
    </div>
  );
}

function ErrorMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="M8 4.5v4M8 11.25v.25" fill="none" stroke="var(--color-content-on-accent)" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function TextField(props: FieldProps & {
  value: string; onValue: (value: string) => void;
  inputMode?: "numeric" | "text"; autoComplete?: string; placeholder?: string;
}) {
  const { id, error, required, value, onValue, inputMode, autoComplete = "off", placeholder } = props;
  return (
    <FieldFrame {...props}>
      <input id={id} className="input" type="text" inputMode={inputMode} autoComplete={autoComplete} placeholder={placeholder}
        spellCheck={false} required={required} aria-invalid={error ? true : undefined} aria-describedby={describedBy(props)}
        value={value} onChange={(event) => onValue(event.target.value)} />
    </FieldFrame>
  );
}

export function SelectField(props: FieldProps & {
  value: string; onValue: (value: string) => void; options: { value: string; label: string }[];
}) {
  const { id, error, required, value, onValue, options } = props;
  return (
    <FieldFrame {...props}>
      <select id={id} className="input input--select" required={required} aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(props)} value={value} onChange={(event) => onValue(event.target.value)}>
        <option value="">{t("field.choose")}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </FieldFrame>
  );
}

export function CheckboxField({ id, label, checked, onChecked }: { id: string; label: string; checked: boolean; onChecked: (checked: boolean) => void }) {
  return (
    <div className="checkbox">
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChecked(event.target.checked)} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

export type NoticeTone = "positive" | "caution" | "negative" | "neutral";

/** Each tone has its own icon shape as well as its own colour, so it never relies on colour alone. */
const NOTICE_ICON: Record<NoticeTone, string> = {
  positive: "M12 3a9 9 0 100 18 9 9 0 000-18zM8 12.5l2.75 2.75L16 9.5",
  caution: "M12 3.5L2.5 20h19zM12 10v4.5M12 17.25v.25",
  negative: "M8.25 3h7.5L21 8.25v7.5L15.75 21h-7.5L3 15.75v-7.5zM9 9l6 6M15 9l-6 6",
  neutral: "M12 3a9 9 0 100 18 9 9 0 000-18zM7.5 12h9",
};

export function Notice({ tone, title, children }: { tone: NoticeTone; title: string; children?: ReactNode }) {
  return (
    <div className={`notice notice--${tone}`} data-tone={tone}>
      <svg className="notice__icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path d={NOTICE_ICON[tone]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="notice__body">
        <h2 className="notice__title">{title}</h2>
        {children}
      </div>
    </div>
  );
}
