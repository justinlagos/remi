"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { DURATION, EASE } from "./motion-tokens";
import { createOpenContext, cx, useOpenState } from "./use-open-state";

const [OpenProvider, useOpen] = createOpenContext("Tooltip");

/** One provider for the app, so moving between tooltips skips the delay. */
export function TooltipProvider({ delayDuration = 400, ...props }: ComponentProps<typeof TooltipPrimitive.Provider>) {
  return <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />;
}

/**
 * A short label for a control, shown on hover and on keyboard focus. Never the only name of a
 * control: icon buttons keep their own accessible name, and the tooltip repeats it for sighted users.
 */
export function Tooltip({ open, defaultOpen, onOpenChange, ...props }: ComponentProps<typeof TooltipPrimitive.Root>) {
  const [isOpen, setOpen] = useOpenState(open, defaultOpen, onOpenChange);
  return (
    <OpenProvider value={{ open: isOpen, setOpen }}>
      <TooltipPrimitive.Root open={isOpen} onOpenChange={setOpen} {...props} />
    </OpenProvider>
  );
}

export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({ className, children, sideOffset = 6, collisionPadding = 8, ...props }: ComponentProps<typeof TooltipPrimitive.Content>) {
  const { open } = useOpen();
  return (
    <AnimatePresence>
      {open && (
        <TooltipPrimitive.Portal forceMount key="tooltip">
          <TooltipPrimitive.Content forceMount asChild data-slot="tooltip-content" sideOffset={sideOffset} collisionPadding={collisionPadding} {...props}>
            <m.div className={cx("tooltip", className)}
              initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: DURATION.instant, ease: EASE.out } }}
              exit={{ opacity: 0, transition: { duration: DURATION.instant, ease: EASE.out } }}>
              {children}
            </m.div>
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}

/** A control with a tooltip: `<WithTooltip label="Copy">{button}</WithTooltip>`. */
export function WithTooltip({ label, children, side }: { label: ReactNode; children: ReactElement; side?: ComponentProps<typeof TooltipPrimitive.Content>["side"] }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}
