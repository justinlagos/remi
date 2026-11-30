"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger, Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/primitives";
import { Icon } from "@/components/ui";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";
import { CtaLink, TextLink } from "./cta-link";
import { Destinations, LinkList, plainWrap, type Currencies } from "./nav-parts";
import { isCurrentHref, NAV_LINKS, NAV_PANELS } from "./site-nav";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  currencies: Currencies;
  /** The trigger, rendered in the header bar. */
  trigger: ReactNode;
};

/**
 * The site menu below 960px, on the product's Sheet primitive (Radix Dialog with shadcn's Sheet
 * anatomy): the full height and width of the screen. The two desktop panels become accordion
 * groups (Radix Accordion) with 56 px rows, then Pricing and Help; Log in and Sign up stay pinned
 * at the foot while the list scrolls. Modal, so focus moves in and is trapped, the page behind is
 * hidden from assistive technology and its scroll is locked; Escape and the close button close
 * it and focus returns to the Menu button; following a link closes it.
 */
export function MenuSheet({ open, onOpenChange, pathname, currencies, trigger }: Props) {
  const close = () => onOpenChange(false);
  const wrap = plainWrap(close);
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
          <Accordion type="single" collapsible className="mkt-sheet__groups">
            {NAV_PANELS.map((panel) => (
              <AccordionItem key={panel.id} value={panel.id} className="mkt-sheet__group">
                <AccordionTrigger className="mkt-sheet__row">{mt(panel.label)}</AccordionTrigger>
                <AccordionContent className="mkt-sheet__panel">
                  <LinkList links={panel.links} pathname={pathname} wrap={wrap} />
                  {panel.destinations && (
                    <>
                      <p id={`sheet-${panel.id}-destinations`} className="mkt-panel__label">{mt("nav.destinations")}</p>
                      <Destinations currencies={currencies} wrap={wrap} labelledBy={`sheet-${panel.id}-destinations`} />
                    </>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <ul className="mkt-sheet__links">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="mkt-sheet__row" aria-current={isCurrentHref(pathname, link.href) ? "page" : undefined} onClick={close}>
                  {mt(link.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mkt-sheet__account">
          <TextLink href={AUTH_ROUTES.logIn} className="mkt-btn mkt-btn--outline mkt-btn--lg">{mt("nav.logIn")}</TextLink>
          <CtaLink href={AUTH_ROUTES.signUp} size="lg">{mt("nav.signUp")}</CtaLink>
        </div>
      </SheetContent>
    </Sheet>
  );
}
