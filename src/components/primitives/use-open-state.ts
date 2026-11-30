"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

/**
 * Open state for an overlay root, controlled or not, so its content can render inside
 * AnimatePresence and play an exit animation before Radix unmounts it.
 */
export function useOpenState(open: boolean | undefined, defaultOpen: boolean | undefined, onOpenChange: ((open: boolean) => void) | undefined) {
  const [own, setOwn] = useState(defaultOpen ?? false);
  const value = open ?? own;
  const setValue = useCallback((next: boolean) => {
    if (open === undefined) setOwn(next);
    onOpenChange?.(next);
  }, [open, onOpenChange]);
  return [value, setValue] as const;
}

export type OpenContextValue = { open: boolean; setOpen: (open: boolean) => void };

export function createOpenContext(name: string) {
  const Context = createContext<OpenContextValue | null>(null);
  function useOpen(): OpenContextValue {
    const value = useContext(Context);
    if (value === null) throw new Error(`${name} parts must be inside <${name}>`);
    return value;
  }
  return [Context.Provider, useOpen] as const;
}

/** Joins class names, skipping empty ones. */
export function cx(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(" ");
}

/**
 * While a select list or a menu is open, Radix traps focus in it and hides the rest of the page
 * from assistive technology with aria-hidden, but leaves that part focusable, so a screen reader's
 * virtual cursor can still land on hidden controls. Making the same elements inert matches what
 * the focus trap already does. Radix marks what it hides with data-aria-hidden, a moment after the
 * list mounts, so this watches for the marks while open.
 */
export function useInertWhileOpen(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const made = new Set<HTMLElement>();
    const apply = () => {
      for (const element of document.querySelectorAll<HTMLElement>('[data-aria-hidden="true"]')) {
        if (!element.inert) { element.inert = true; made.add(element); }
      }
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-aria-hidden"] });
    // Undone as soon as it closes, before Radix hands focus back to the trigger inside that part.
    return () => { observer.disconnect(); for (const element of made) element.inert = false; };
  }, [open]);
}
