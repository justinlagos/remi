"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ErrorState, Icon } from "@/components/ui";
import { currencyName } from "@/lib/format";
import type { QueryState } from "@/lib/use-query";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import { LinkArrow as Arrow } from "./cta-link";
import { PLATES } from "./media";
import { PhonePlate } from "./phone-plate";
import { EXAMPLE_PAYMENT_METHODS } from "./phone-screens/example-data";
import { destinationHref, isCurrentHref, type NavLink, type NavPanel } from "./site-nav";

/**
 * The pieces the desktop panels and the phone menu share: the featured card, a list of
 * described links and the list of currencies. `wrap` puts each link in whatever the surrounding
 * menu needs (Radix NavigationMenuLink on desktop, a link that closes the sheet on a phone).
 */
export type WrapLink = (link: { key: string; href: string; current: boolean; className: string; children: ReactNode }) => ReactNode;

export type Currencies = QueryState<string[]>;

export function FeaturedCard({ panel, wrap }: { panel: NavPanel; wrap: WrapLink }) {
  const { featured } = panel;
  const send = panel.id === "send";
  return wrap({
    key: "featured",
    href: featured.href,
    current: false,
    className: "mkt-featured",
    children: (
      <>
        <span className="mkt-featured__text" data-surface={send ? "violet" : "midnight"}>
          <span className="mkt-featured__eyebrow">{mt("nav.featured")}</span>
          <span className="mkt-featured__title">{mt(featured.title)}</span>
          <span className="mkt-featured__body">{mt(featured.body)}</span>
          <span className="mkt-featured__link">{mt(featured.link)}<Arrow /></span>
        </span>
        <span className="mkt-featured__art" data-surface={send ? "violet" : "midnight"} aria-hidden="true">
          {send ? <PhonePlate plate={PLATES.violet} label="" className="mkt-featured__phone" /> : <PaymentRows />}
        </span>
      </>
    ),
  });
}

/**
 * The two ways to pay, as a small "Pay with" panel like the slip's: held inside the card with
 * room on every side, the card chosen. A label may wrap, a row never runs off the card.
 */
function PaymentRows() {
  return (
    <span className="mkt-featured__pay">
      <span className="mkt-featured__pay-label">{t("pay.slip.payWith")}</span>
      {EXAMPLE_PAYMENT_METHODS.map((method, index) => (
        <span key={method.label} className="mkt-featured__row" data-chosen={index === 0 || undefined}>
          <span className="mkt-featured__row-icon"><Icon name={method.icon} size={16} /></span>
          <span>{method.label}</span>
        </span>
      ))}
    </span>
  );
}

export function LinkList({ links, pathname, wrap, labelledBy }: { links: NavLink[]; pathname: string; wrap: WrapLink; labelledBy?: string }) {
  return (
    <ul className="mkt-navlist" aria-labelledby={labelledBy}>
      {links.map((link) => (
        <li key={link.label}>
          {wrap({
            key: link.label,
            href: link.href,
            current: isCurrentHref(pathname, link.href),
            className: "mkt-navlist__link",
            children: (
              <>
                <span className="mkt-navlist__title">{mt(link.label)}<Arrow /></span>
                {link.body && <span className="mkt-navlist__body">{mt(link.body)}</span>}
              </>
            ),
          })}
        </li>
      ))}
    </ul>
  );
}

/** One link per currency money can be sent to (api.getCorridors()), with its loading, empty and error states. */
export function Destinations({ currencies, wrap, labelledBy }: { currencies: Currencies; wrap: WrapLink; labelledBy?: string }) {
  if (currencies.error) return <ErrorState error={new Error(mt("calc.currenciesError"))} onRetry={currencies.reload} />;
  if (!currencies.data) {
    return (
      <>
        <p role="status" className="sr-only">{mt("home.corridors.loading")}</p>
        <ul className="mkt-destinations" aria-hidden="true">
          {[0, 1, 2, 3].map((index) => <li key={index} className="mkt-destinations__skeleton" />)}
        </ul>
      </>
    );
  }
  if (currencies.data.length === 0) return <p className="mkt-navlist__body">{mt("home.corridors.empty")}</p>;
  return (
    <ul className="mkt-destinations" aria-labelledby={labelledBy}>
      {currencies.data.map((code) => (
        <li key={code}>
          {wrap({
            key: code,
            href: destinationHref(code),
            current: false,
            className: "mkt-destinations__link",
            children: <><span className="mkt-pill__code">{code}</span><span>{currencyName(code)}</span></>,
          })}
        </li>
      ))}
    </ul>
  );
}

/** A plain router link for menus without their own link component. */
export function plainWrap(onSelect?: () => void): WrapLink {
  // eslint-disable-next-line react/display-name -- a render function, not a component
  return ({ key, href, current, className, children }) => (
    <Link key={key} href={href} className={className} aria-current={current ? "page" : undefined} onClick={onSelect}>{children}</Link>
  );
}
