"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Toast as ToastPrimitive } from "radix-ui";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { t } from "@/messages/en";
import { DURATION, EASE, alongBrandAngle } from "./motion-tokens";

export type ToastTone = "positive" | "neutral" | "negative";
export type ToastInput = {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** Milliseconds on screen. Errors stay longer by default. */
  duration?: number;
};
type Item = ToastInput & { id: number; open: boolean };

type ToastApi = { toast: (input: ToastInput) => number; dismiss: (id: number) => void };
const ToastContext = createContext<ToastApi | null>(null);

/** `const { toast } = useToast(); toast({ title: t("…") })`. Needs `ToastProvider` above it. */
export function useToast(): ToastApi {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}

/** The same icon shapes as notices: circle tick, octagon cross, circle dash. */
const ICON: Record<ToastTone, string> = {
  positive: "M12 3a9 9 0 100 18 9 9 0 000-18zM8 12.5l2.75 2.75L16 9.5",
  negative: "M8.25 3h7.5L21 8.25v7.5L15.75 21h-7.5L3 15.75v-7.5zM9 9l6 6M15 9l-6 6",
  neutral: "M12 3a9 9 0 100 18 9 9 0 000-18zM7.5 12h9",
};

const enterFrom = alongBrandAngle(-16);

/**
 * Short confirmations and failures that do not need an answer, on Radix Toast: announced to
 * screen readers (politely for confirmations, at once for errors), paused on hover and focus,
 * reachable with F8, and swiped away to the right.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);
  const toast = useCallback((input: ToastInput) => {
    const id = ++next.current;
    // One at a time keeps the corner quiet: a new message replaces the last.
    setItems([{ ...input, id, open: true }]);
    return id;
  }, []);
  const api = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      <ToastPrimitive.Provider label={t("toast.label")} swipeDirection="right">
        {children}
        <ToastPrimitive.Viewport className="toast-viewport" label={t("toast.region")} />
        <ToastList items={items} onDismiss={dismiss} />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}

function ToastList({ items, onDismiss }: { items: Item[]; onDismiss: (id: number) => void }) {
  return (
    <AnimatePresence initial={false}>
      {items.map((item) => {
        const tone = item.tone ?? "positive";
        return (
          <ToastPrimitive.Root key={item.id} forceMount asChild open={item.open}
            type={tone === "negative" ? "foreground" : "background"}
            duration={item.duration ?? (tone === "negative" ? 8000 : 5000)}
            onOpenChange={(open) => { if (!open) onDismiss(item.id); }}>
            <m.li className="toast" data-tone={tone}
              initial={{ opacity: 0, ...enterFrom }} animate={{ opacity: 1, x: 0, y: 0, transition: { duration: DURATION.base, ease: EASE.out } }}
              exit={{ opacity: 0, transition: { duration: DURATION.fast, ease: EASE.out } }}>
              <svg className="toast__icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                <path d={ICON[tone]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className="toast__body">
                <ToastPrimitive.Title className="toast__title">{item.title}</ToastPrimitive.Title>
                {item.description && <ToastPrimitive.Description className="toast__description">{item.description}</ToastPrimitive.Description>}
              </div>
              <ToastPrimitive.Close className="toast__close" aria-label={t("toast.close")}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                </svg>
              </ToastPrimitive.Close>
            </m.li>
          </ToastPrimitive.Root>
        );
      })}
    </AnimatePresence>
  );
}
