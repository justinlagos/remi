"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { t } from "@/messages/en";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./primitives/select";
import { ErrorMark } from "./ui";

/**
 * Form controls: one module for every form (auth, recipients, send). Each control has a label,
 * optional help text and an inline error. The control is tied to its help and error with
 * aria-describedby, and the error is announced when it appears, with "Error:" read before it.
 * Validation lives with the screen (see lib/field-validation.ts and lib/auth-errors.ts).
 */
type FieldProps = {
  id: string;
  label: ReactNode;
  help?: string;
  error?: string;
  /** Required fields carry no marker; any other field is labelled "(optional)". */
  required?: boolean;
};
type InputProps = Omit<ComponentProps<"input">, "id" | "className" | "aria-invalid" | "aria-describedby" | "required">;

const helpId = (id: string) => `${id}-help`;
const errorId = (id: string) => `${id}-error`;
const describedBy = ({ id, help, error }: Pick<FieldProps, "id" | "help" | "error">) =>
  [help && helpId(id), error && errorId(id)].filter(Boolean).join(" ") || undefined;

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p className="field__error" id={errorId(id)} role="alert">
      <ErrorMark />
      <span><span className="sr-only">{t("field.errorPrefix")} </span>{error}</span>
    </p>
  );
}

function FieldFrame({ id, label, help, error, required, children }: FieldProps & { children: ReactNode }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}{!required && <span className="field__optional"> {t("field.optional")}</span>}
      </label>
      {help && <p className="field__help" id={helpId(id)}>{help}</p>}
      {children}
      <FieldError id={id} error={error} />
    </div>
  );
}

/** A labelled text input. Pass `onValue` for the text, or `onChange` for the event. */
export function TextField({ id, label, help, error, required, onValue, onChange, inputClassName, autoComplete = "off", spellCheck = false, ...input }:
  FieldProps & InputProps & { onValue?: (value: string) => void; inputClassName?: string }) {
  return (
    <FieldFrame id={id} label={label} help={help} error={error} required={required}>
      <input type="text" {...input} id={id} className={["input", inputClassName].filter(Boolean).join(" ")}
        autoComplete={autoComplete} spellCheck={spellCheck} required={required}
        aria-invalid={error ? true : undefined} aria-describedby={describedBy({ id, help, error })}
        onChange={(event) => { onChange?.(event); onValue?.(event.target.value); }} />
    </FieldFrame>
  );
}

/** A password input with a show and hide button that works from the keyboard. */
export function PasswordField({ id, label, help, error, required, ...input }: FieldProps & Omit<InputProps, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <FieldFrame id={id} label={label} help={help} error={error} required={required}>
      <div className="password">
        <input {...input} id={id} className="input" type={shown ? "text" : "password"} required={required}
          autoCapitalize="none" autoCorrect="off" spellCheck={false}
          aria-invalid={error ? true : undefined} aria-describedby={describedBy({ id, help, error })} />
        <button type="button" className="password__toggle" aria-controls={id}
          aria-label={t(shown ? "auth.password.hideLabel" : "auth.password.showLabel")} onClick={() => setShown((value) => !value)}>
          {t(shown ? "auth.password.hide" : "auth.password.show")}
        </button>
      </div>
    </FieldFrame>
  );
}

/**
 * A choice from a list, on the Radix Select (the same list as the currency picker), sized like a
 * text input. An empty value shows "Choose an option".
 */
export function SelectField({ id, label, help, error, required, value, onValue, options }: FieldProps & {
  value: string; onValue: (value: string) => void; options: { value: string; label: string }[];
}) {
  return (
    <FieldFrame id={id} label={label} help={help} error={error} required={required}>
      <Select value={value} onValueChange={onValue} required={required}>
        <SelectTrigger id={id} className="input select-field" aria-invalid={error ? true : undefined} aria-describedby={describedBy({ id, help, error })}>
          <SelectValue placeholder={t("field.choose")} />
        </SelectTrigger>
        <SelectContent align="start">
          {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </FieldFrame>
  );
}

/** A checkbox with its label, and an error when it must be ticked. */
export function CheckboxField({ id, label, checked, onChecked, error, required }: {
  id: string; label: ReactNode; checked: boolean; onChecked: (checked: boolean) => void; error?: string; required?: boolean;
}) {
  return (
    <div className="field">
      <div className="checkbox">
        <input id={id} type="checkbox" required={required} checked={checked} onChange={(event) => onChecked(event.target.checked)}
          aria-invalid={error ? true : undefined} aria-describedby={describedBy({ id, error })} />
        <label htmlFor={id}>{label}</label>
      </div>
      <FieldError id={id} error={error} />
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

export type FormFailure = { message: string; detail?: string };

/**
 * A failed submit, announced as an alert and given focus. Pass a new object for every
 * failure so a repeated message is focused again.
 */
export function FormError({ failure }: { failure: FormFailure | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (failure) ref.current?.focus(); }, [failure]);
  if (!failure) return null;
  return (
    <div ref={ref} className="form-error" role="alert" tabIndex={-1}>
      <svg className="form-error__icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path d={NOTICE_ICON.negative} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="form-error__body">
        <p className="form-error__title">{t("auth.error.title")}</p>
        <p>{failure.message}</p>
        {failure.detail && <p className="bold">{failure.detail}</p>}
      </div>
    </div>
  );
}

/** Moves focus to the first field in `ids` that has an error. Returns true if one did. */
export function focusFirstInvalid(ids: Array<[id: string, error: string | undefined]>): boolean {
  const first = ids.find(([, error]) => error);
  if (!first) return false;
  document.getElementById(first[0])?.focus();
  return true;
}
