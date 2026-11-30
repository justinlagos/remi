"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { AUTH_ROUTES, PRIMARY_NAV } from "@/lib/marketing-site";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import { CtaLink, TextLink } from "./cta-link";

/**
 * Site header. One navigation list serves every width: inline from 960px up, and a
 * disclosure menu below that. Escape closes the menu and returns focus to its button.
 */
export function SiteHeader() {
  const pathname = usePathname();
  // The menu is tied to the page it was opened on, so following a link closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenOn(null);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <header className="mkt-header">
      <div className="mkt-container mkt-header__bar">
        <Link href="/" className="mkt-wordmark">{t("app.name")}</Link>
        <button ref={button} type="button" className="btn btn--neutral btn--sm mkt-menu-button"
          aria-expanded={open} aria-controls="site-menu" onClick={() => setOpenOn(open ? null : pathname)}>
          <Icon name={open ? "close" : "menu"} />{mt("nav.menu")}
        </button>
        <div id="site-menu" className="mkt-menu" data-open={open}>
          <nav aria-label={mt("nav.label")}>
            <ul className="mkt-nav__list">
              {PRIMARY_NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="mkt-nav__link" aria-current={isCurrent(item.href) ? "page" : undefined}>
                    {mt(item.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mkt-account">
            <TextLink href={AUTH_ROUTES.logIn} className="btn btn--neutral btn--sm mkt-account__login">{mt("nav.logIn")}</TextLink>
            <CtaLink href={AUTH_ROUTES.signUp} size="sm">{mt("nav.signUp")}</CtaLink>
          </div>
        </div>
      </div>
    </header>
  );
}
