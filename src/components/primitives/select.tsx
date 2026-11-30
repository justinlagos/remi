"use client";

import { Select as SelectPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cx, useInertWhileOpen, useOpenState } from "./use-open-state";

/**
 * A select on Radix with shadcn/ui's anatomy: keyboard, typeahead, collision handling and a
 * listbox screen readers understand. The list opens in a portal.
 *
 * Motion: unlike the other overlays this one animates in CSS on `data-state`, because Radix keeps
 * the closed list mounted (the trigger's value and typeahead on the closed trigger read it), which
 * an AnimatePresence wrapper would remove. Radix waits for the closing animation before unmounting.
 */
export function Select({ open, defaultOpen, onOpenChange, ...props }: ComponentProps<typeof SelectPrimitive.Root>) {
  const [isOpen, setOpen] = useOpenState(open, defaultOpen, onOpenChange);
  useInertWhileOpen(isOpen);
  return <SelectPrimitive.Root open={isOpen} onOpenChange={setOpen} {...props} />;
}

export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger data-slot="select-trigger" className={cx("select-trigger", className)} {...props}>
      {children}
      <SelectPrimitive.Icon asChild>
        <svg className="select-trigger__icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function ScrollIcon({ up }: { up?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d={up ? "M4 10l4-4 4 4" : "M4 6l4 4 4-4"} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SelectContent({ className, children, position = "popper", sideOffset = 8, collisionPadding = 16, ...props }: ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content data-slot="select-content" className={cx("select-content", className)} position={position}
        sideOffset={sideOffset} collisionPadding={collisionPadding} {...props}>
        <SelectPrimitive.ScrollUpButton className="select-scroll"><ScrollIcon up /></SelectPrimitive.ScrollUpButton>
        <SelectPrimitive.Viewport className="select-viewport">{children}</SelectPrimitive.Viewport>
        <SelectPrimitive.ScrollDownButton className="select-scroll"><ScrollIcon /></SelectPrimitive.ScrollDownButton>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectLabel({ className, ...props }: ComponentProps<typeof SelectPrimitive.Label>) {
  return <SelectPrimitive.Label data-slot="select-label" className={cx("select-label", className)} {...props} />;
}

/**
 * One option. `children` is what the trigger shows once it is chosen; `description` is shown in
 * the list only (for example the currency name next to its code).
 */
export function SelectItem({ className, children, description, ...props }: ComponentProps<typeof SelectPrimitive.Item> & { description?: string }) {
  return (
    // Radix names an option by its ItemText alone ("GBP"); with a description, name it by its whole
    // content ("GBP British pound") so screen readers hear what the list shows.
    <SelectPrimitive.Item data-slot="select-item" className={cx("select-item", className)}
      {...(description ? { "aria-labelledby": undefined } : {})} {...props}>
      <span className="select-item__text">
        <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
        {/* The space keeps the accessible name readable: "GBP British pound". */}
        {description && <> <span className="select-item__description">{description}</span></>}
      </span>
      <SelectPrimitive.ItemIndicator className="select-item__indicator">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

export function SelectSeparator({ className, ...props }: ComponentProps<typeof SelectPrimitive.Separator>) {
  return <SelectPrimitive.Separator data-slot="select-separator" className={cx("separator", className)} {...props} />;
}
