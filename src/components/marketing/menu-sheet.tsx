"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/primitives";
import { Icon } from "@/components/ui";
import { AUTH_ROUTES, PRIMARY_NAV } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";
import { CtaLink, TextLink } from "./cta-link";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isCurrent: (href: string) => boolean;
  /** The trigger, rendered in the header bar. */
  trigger: ReactNode;
};

/**
 * The site menu below 960px, on the product's Sheet primitive (Radix Dialog with shadcn's Sheet
 * anatomy, src/components/primitives): a panel from the right edge over the Midnight scrim.
 * Modal, so focus moves in and is trapped, the page behind is hidden from assistive technology
 * and its scroll is locked; Escape, the scrim and the close button close it and focus returns to
 * the Menu button; following a link closes it. The primitive runs the slide in and out with
 * Motion, and with reduced motion it appears and leaves at once. marketing.css (.mkt-sheet) sets
 * the site's own layout inside it.
 */
export function MenuSheet({ open, onOpenChange, isCurrent, trigger }: Props) {
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent side="right" className="mkt-sheet" aria-describedby={undefined}>
        <div className="mkt-sheet__bar">
          <Link href="/" className="mkt-logo" onClick={close}><Logo colourway="primary" height={28} /></Link>
          <SheetTitle className="sr-only">{mt("nav.menu")}</SheetTitle>
          <SheetClose className="mkt-menu-button mkt-sheet__close">
            <Icon name="close" />{mt("nav.close")}
          </SheetClose>
        </div>
        <nav aria-label={mt("nav.label")} className="mkt-sheet__nav">
          <ul className="mkt-sheet__list">
            {PRIMARY_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="mkt-sheet__link" aria-current={isCurrent(item.href) ? "page" : undefined} onClick={close}>
                  {mt(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mkt-sheet__account">
          <TextLink href={AUTH_ROUTES.logIn} className="mkt-btn mkt-btn--outline">{mt("nav.logIn")}</TextLink>
          <CtaLink href={AUTH_ROUTES.signUp}>{mt("nav.signUp")}</CtaLink>
        </div>
      </SheetContent>
    </Sheet>
  );
}
