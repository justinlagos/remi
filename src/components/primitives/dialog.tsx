"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { DURATION, EASE, alongBrandAngle } from "./motion-tokens";
import { createOpenContext, cx, useOpenState } from "./use-open-state";

const [OpenProvider, useOpen] = createOpenContext("Dialog");
export { useOpen as useDialogOpen };

/**
 * A modal dialog on Radix with shadcn/ui's anatomy: focus moves in and is trapped, Escape and the
 * scrim close it, focus returns to the trigger, the rest of the page is hidden from assistive
 * technology. `Sheet` uses the same root.
 */
export function Dialog({ open, defaultOpen, onOpenChange, ...props }: ComponentProps<typeof DialogPrimitive.Root>) {
  const [isOpen, setOpen] = useOpenState(open, defaultOpen, onOpenChange);
  return (
    <OpenProvider value={{ open: isOpen, setOpen }}>
      <DialogPrimitive.Root open={isOpen} onOpenChange={setOpen} {...props} />
    </OpenProvider>
  );
}

export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/** The scrim and the panel, kept mounted while they animate out. */
export function OverlayPortal({ children }: { children: ReactNode }) {
  const { open } = useOpen();
  return (
    <AnimatePresence>
      {open && (
        <DialogPrimitive.Portal forceMount key="overlay">
          <DialogPrimitive.Overlay forceMount asChild>
            <m.div className="overlay-scrim" data-slot="dialog-overlay"
              initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: DURATION.base, ease: EASE.out } }}
              exit={{ opacity: 0, transition: { duration: DURATION.fast, ease: EASE.out } }} />
          </DialogPrimitive.Overlay>
          {children}
        </DialogPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}

// A dialog rises a short way along the brand angle as it appears.
const rise = alongBrandAngle(-12);

export function DialogContent({ className, children, ...props }: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <OverlayPortal>
      <DialogPrimitive.Content forceMount asChild data-slot="dialog-content" {...props}>
        <m.div className={cx("dialog", className)}
          initial={{ opacity: 0, ...rise }} animate={{ opacity: 1, x: 0, y: 0, transition: { duration: DURATION.base, ease: EASE.out } }}
          exit={{ opacity: 0, transition: { duration: DURATION.fast, ease: EASE.out } }}>
          {children}
        </m.div>
      </DialogPrimitive.Content>
    </OverlayPortal>
  );
}

export function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="dialog-header" className={cx("dialog__header", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="dialog-footer" className={cx("dialog__footer", className)} {...props} />;
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cx("dialog__title", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description data-slot="dialog-description" className={cx("dialog__description", className)} {...props} />;
}
