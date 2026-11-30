"use client";

import { useDragControls } from "motion/react";
import * as m from "motion/react-m";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, OverlayPortal, useDialogOpen } from "./dialog";
import { DURATION, EASE } from "./motion-tokens";
import { cx } from "./use-open-state";

/** A panel that slides in from an edge. Same root and behaviour as `Dialog`. */
export const Sheet = Dialog;
export const SheetTrigger = DialogTrigger;
export const SheetClose = DialogClose;
export const SheetHeader = DialogHeader;
export const SheetFooter = DialogFooter;
export const SheetTitle = DialogTitle;
export const SheetDescription = DialogDescription;

type Side = "left" | "right" | "bottom";

const OFFSCREEN: Record<Side, { x?: string; y?: string }> = {
  left: { x: "-100%" },
  right: { x: "100%" },
  bottom: { y: "100%" },
};

/** How far down, or how fast, a bottom sheet has to be swiped before it closes. */
const SWIPE_DISTANCE = 96;
const SWIPE_VELOCITY = 600;

/**
 * The sheet panel. `side="bottom"` has a grab handle that can be swiped down to close it;
 * Escape, the scrim and any close button work on every side.
 */
export function SheetContent({ side = "right", className, children, ...props }: ComponentProps<typeof DialogPrimitive.Content> & { side?: Side }) {
  const drag = useDragControls();
  const { setOpen } = useDialogOpen();
  const bottom = side === "bottom";
  return (
    <OverlayPortal>
      <DialogPrimitive.Content forceMount asChild data-slot="sheet-content" {...props}>
        <m.div className={cx("sheet", `sheet--${side}`, className)} data-side={side}
          initial={OFFSCREEN[side]} animate={{ x: 0, y: 0, transition: { duration: DURATION.slow, ease: EASE.out } }}
          exit={{ ...OFFSCREEN[side], transition: { duration: DURATION.base, ease: EASE.inOut } }}
          {...(bottom ? {
            drag: "y" as const, dragControls: drag, dragListener: false, dragConstraints: { top: 0, bottom: 0 }, dragElastic: { top: 0, bottom: 0.6 },
            onDragEnd: (_: unknown, info: { offset: { y: number }; velocity: { y: number } }) => {
              if (info.offset.y > SWIPE_DISTANCE || info.velocity.y > SWIPE_VELOCITY) setOpen(false);
            },
          } : {})}>
          {bottom && (
            // Pointer only: keyboard and screen reader users close the sheet with Escape or its buttons.
            <div className="sheet__handle" aria-hidden="true" onPointerDown={(event) => drag.start(event)}><span /></div>
          )}
          {children}
        </m.div>
      </DialogPrimitive.Content>
    </OverlayPortal>
  );
}
