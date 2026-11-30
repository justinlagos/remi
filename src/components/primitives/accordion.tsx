"use client";

import { Accordion as AccordionPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cx } from "./use-open-state";

/**
 * Sections that open and close in place, on Radix Accordion with shadcn/ui's anatomy (Root,
 * Item, Trigger in a heading, Content), styled in primitives.css with the tokens.
 *
 * Radix gives the behaviour: each trigger is a button in a heading with aria-expanded and
 * aria-controls; Enter and Space toggle it; ArrowUp, ArrowDown, Home and End move between
 * triggers. The content's height is exposed as a CSS variable, so it can animate open; with
 * reduced motion it opens at once.
 */
export function Accordion(props: ComponentProps<typeof AccordionPrimitive.Root>) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />;
}

export function AccordionItem({ className, ...props }: ComponentProps<typeof AccordionPrimitive.Item>) {
  return <AccordionPrimitive.Item data-slot="accordion-item" className={cx("accordion__item", className)} {...props} />;
}

export function AccordionTrigger({ className, children, ...props }: ComponentProps<typeof AccordionPrimitive.Trigger>) {
  return (
    <AccordionPrimitive.Header className="accordion__header">
      <AccordionPrimitive.Trigger data-slot="accordion-trigger" className={cx("accordion__trigger", className)} {...props}>
        {children}
        <svg className="accordion__chevron" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

export function AccordionContent({ className, children, ...props }: ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content data-slot="accordion-content" className="accordion__content" {...props}>
      <div className={cx("accordion__body", className)}>{children}</div>
    </AccordionPrimitive.Content>
  );
}
