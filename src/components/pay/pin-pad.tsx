"use client";

import { forwardRef, useId } from "react";
import { Icon } from "@/components/ui";
import { t } from "@/messages/en";

export const PIN_MAX = 6;
export const PIN_MIN = 4;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * A PIN pad: large number keys and a delete key, the digits shown only as dots. The pad is a
 * group named "PIN pad"; how many digits are entered is announced politely. Typing on a hardware
 * keyboard is handled by the surrounding sheet (`pinKey`), so it works wherever focus is.
 */
export const PinPad = forwardRef<HTMLDivElement, {
  value: string; onValue: (value: string) => void; disabled?: boolean; describedBy?: string; announcement: string;
  /** Counts wrong PINs: each new one shakes the dots once (not with reduced motion). */
  shake?: number;
}>(function PinPad({ value, onValue, disabled, describedBy, announcement, shake = 0 }, ref) {
  const hintId = useId();
  const press = (digit: string) => { if (!disabled && value.length < PIN_MAX) onValue(value + digit); };
  return (
    <div ref={ref} className="pin-pad" role="group" aria-label={t("pay.confirm.pinPad")} aria-describedby={[hintId, describedBy].filter(Boolean).join(" ")} tabIndex={-1}>
      <p id={hintId} className="pin-pad__hint">{t("pay.confirm.pinHint")}</p>
      <div key={shake} className="pin-pad__dots" data-shake={shake > 0 || undefined} aria-hidden="true">
        {/* Four places to start; a fifth and sixth appear as they are typed, so a 4-digit PIN never looks unfinished. */}
        {Array.from({ length: Math.max(PIN_MIN, value.length) }, (_, index) => (
          <span key={index} className="pin-pad__dot" data-filled={index < value.length || undefined} />
        ))}
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
      <div className="pin-pad__keys">
        {KEYS.map((digit) => (
          <button key={digit} type="button" className="pin-pad__key" disabled={disabled} onClick={() => press(digit)}>{digit}</button>
        ))}
        <span className="pin-pad__gap" aria-hidden="true" />
        <button type="button" className="pin-pad__key" disabled={disabled} onClick={() => press("0")}>0</button>
        <button type="button" className="pin-pad__key pin-pad__key--erase" disabled={disabled || value.length === 0}
          aria-label={t("pay.confirm.delete")} onClick={() => onValue(value.slice(0, -1))}>
          <Icon name="erase" size={24} />
        </button>
      </div>
    </div>
  );
});

/** What a key press does to the PIN: a digit, Backspace or Delete. Null for any other key. */
export function pinKey(value: string, key: string): string | null {
  if (/^\d$/.test(key)) return value.length < PIN_MAX ? value + key : value;
  if (key === "Backspace" || key === "Delete") return value.slice(0, -1);
  return null;
}

/** "3 digits entered", for the live region. */
export function pinAnnouncement(count: number): string {
  if (count === 0) return t("pay.confirm.pinCleared");
  return count === 1 ? t("pay.confirm.pinCountOne") : t("pay.confirm.pinCount", { count });
}
