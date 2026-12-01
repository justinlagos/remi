"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { t } from "@/messages/en";

const MAX_LENGTH = 2000;

/**
 * The message field pinned to the bottom of the conversation: it grows with the text, Enter
 * sends and Shift+Enter adds a line. The mic button focuses the field and explains that the
 * keyboard's own dictation works (voice in the app comes in a later phase).
 */
export function Composer({ onSend, busy, disabled, autoFocus }: {
  onSend: (text: string) => void; busy: boolean; disabled?: boolean; autoFocus?: boolean;
}) {
  const [text, setText] = useState("");
  const [hint, setHint] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

  // Grow with the content, up to the cap set in remi.css.
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [text]);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), 8000);
    return () => clearTimeout(timer);
  }, [hint]);

  useEffect(() => {
    // Wide screens only: on a phone, focusing would open the keyboard over the introduction.
    if (autoFocus && window.matchMedia("(min-width: 840px)").matches) field.current?.focus();
  }, [autoFocus]);

  const empty = text.trim().length === 0;
  const blocked = busy || disabled || empty;

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (blocked) return;
    onSend(text.trim());
    setText("");
    setHint(false);
    field.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form className="remi-composer" onSubmit={submit} aria-busy={busy || undefined}>
      <div className="remi-composer__box">
        <label className="sr-only" htmlFor="remi-message">{t("remi.composer.label")}</label>
        <textarea id="remi-message" ref={field} className="remi-composer__field" rows={1} value={text} maxLength={MAX_LENGTH}
          placeholder={t("remi.composer.placeholder")} autoComplete="off" enterKeyHint="send" disabled={disabled}
          aria-describedby="remi-composer-note"
          onChange={(event) => setText(event.target.value)} onKeyDown={onKeyDown} />
        <button type="button" className="remi-composer__icon" aria-label={t("remi.composer.mic")} aria-expanded={hint}
          aria-controls="remi-mic-hint" disabled={disabled}
          onClick={() => { field.current?.focus(); setHint(true); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3zM6.5 11.5a5.5 5.5 0 0011 0M12 17v3.5M9 20.5h6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button type="submit" className="remi-composer__send" aria-label={busy ? t("remi.composer.busy") : t("remi.composer.send")}
          aria-disabled={blocked || undefined} disabled={disabled}>
          {busy ? <span className="btn__spinner" aria-hidden="true" /> : (
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
      <p id="remi-mic-hint" className="remi-composer__hint" role="status">{hint ? t("remi.composer.micHint") : ""}</p>
      <p id="remi-composer-note" className="remi-composer__note">{t("remi.composer.note")}</p>
    </form>
  );
}
