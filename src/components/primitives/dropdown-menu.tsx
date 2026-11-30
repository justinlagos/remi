"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { DURATION, EASE, MOTION_RISE } from "./motion-tokens";
import { createOpenContext, cx, useInertWhileOpen, useOpenState } from "./use-open-state";

const [OpenProvider, useOpen] = createOpenContext("DropdownMenu");

/**
 * A menu on Radix with shadcn/ui's anatomy: arrow keys move between items, typeahead, Escape
 * closes and hands focus back to the trigger. The list rises into place from its trigger.
 */
export function DropdownMenu({ open, defaultOpen, onOpenChange, ...props }: ComponentProps<typeof MenuPrimitive.Root>) {
  const [isOpen, setOpen] = useOpenState(open, defaultOpen, onOpenChange);
  useInertWhileOpen(isOpen);
  return (
    <OpenProvider value={{ open: isOpen, setOpen }}>
      <MenuPrimitive.Root open={isOpen} onOpenChange={setOpen} {...props} />
    </OpenProvider>
  );
}

export const DropdownMenuTrigger = MenuPrimitive.Trigger;
export const DropdownMenuGroup = MenuPrimitive.Group;

export function DropdownMenuContent({ className, children, sideOffset = 8, collisionPadding = 16, side = "bottom", ...props }: ComponentProps<typeof MenuPrimitive.Content>) {
  const { open } = useOpen();
  // It rises from the side it opens on: up from a trigger below it, down from one above.
  const from = side === "top" ? MOTION_RISE : -MOTION_RISE;
  return (
    <AnimatePresence>
      {open && (
        <MenuPrimitive.Portal forceMount key="menu">
          <MenuPrimitive.Content forceMount asChild data-slot="dropdown-menu-content" sideOffset={sideOffset} side={side}
            collisionPadding={collisionPadding} {...props}>
            <m.div className={cx("menu", className)}
              initial={{ opacity: 0, y: from }} animate={{ opacity: 1, y: 0, transition: { duration: DURATION.fast, ease: EASE.out } }}
              exit={{ opacity: 0, transition: { duration: DURATION.instant, ease: EASE.out } }}>
              {children}
            </m.div>
          </MenuPrimitive.Content>
        </MenuPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}

export function DropdownMenuItem({ className, tone, ...props }: ComponentProps<typeof MenuPrimitive.Item> & { tone?: "negative" }) {
  return <MenuPrimitive.Item data-slot="dropdown-menu-item" data-tone={tone} className={cx("menu__item", className)} {...props} />;
}

export function DropdownMenuLabel({ className, ...props }: ComponentProps<typeof MenuPrimitive.Label>) {
  return <MenuPrimitive.Label data-slot="dropdown-menu-label" className={cx("menu__label", className)} {...props} />;
}

export function DropdownMenuSeparator({ className, ...props }: ComponentProps<typeof MenuPrimitive.Separator>) {
  return <MenuPrimitive.Separator data-slot="dropdown-menu-separator" className={cx("separator", className)} {...props} />;
}
