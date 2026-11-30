"use client";

import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { t } from "@/messages/en";

type FieldProps = { id: string; label: string; error?: string; hint?: string };
type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className" | "aria-invalid" | "aria-describedby">;

const describedBy = (id: string, hint?: string, error?: string) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

function FieldNotes({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  return (
    <>
      {hint && <p id={`${id}-hint`} className="field__hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="field__error" role="alert">{error}</p>}
    </>
  );
}

/** A labelled input. Its hint and error are linked to it with aria-describedby. */
export function TextField({ id, label, error, hint, inputClassName, ...input }: FieldProps & InputProps & { inputClassName?: string }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <input {...input} id={id} className={["input", inputClassName].filter(Boolean).join(" ")}
        aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} />
      <FieldNotes id={id} hint={hint} error={error} />
    </div>
  );
}

/** A password input with a show and hide button that works from the keyboard. */
export function PasswordField({ id, label, error, hint, ...input }: FieldProps & Omit<InputProps, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <div className="password">
        <input {...input} id={id} className="input" type={shown ? "text" : "password"}
          autoCapitalize="none" autoCorrect="off" spellCheck={false}
          aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} />
        <button type="button" className="password__toggle" aria-controls={id}
          aria-label={t(shown ? "auth.password.hideLabel" : "auth.password.showLabel")} onClick={() => setShown((value) => !value)}>
          {t(shown ? "auth.password.hide" : "auth.password.show")}
        </button>
      </div>
      <FieldNotes id={id} hint={hint} error={error} />
    </div>
  );
}

/** A required checkbox with its label and error. */
export function CheckField({ id, error, checked, onChange, children }: { id: string; error?: string; checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <div className="field">
      <div className="check">
        <input id={id} type="checkbox" required checked={checked} onChange={(event) => onChange(event.target.checked)}
          aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, undefined, error)} />
        <label htmlFor={id}>{children}</label>
      </div>
      <FieldNotes id={id} error={error} />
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
      <p className="form-error__title">{t("auth.error.title")}</p>
      <p>{failure.message}</p>
      {failure.detail && <p className="bold">{failure.detail}</p>}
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
