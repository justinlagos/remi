"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { Icon } from "@/components/ui";
import { AUTH_ROUTES, PRIMARY_NAV } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";
import { CtaLink, TextLink } from "./cta-link";

type Tone = "light" | "dark" | "violet";

/** Height of the line the header samples to decide its tone: the middle of the bar. */
const SAMPLE_Y = 36;

/** The tone of whatever section sits under the header, from the nearest data-tone ancestor. */
function toneUnderHeader(header: HTMLElement): Tone | null {
  const x = Math.round(window.innerWidth / 2);
  for (const element of document.elementsFromPoint(x, SAMPLE_Y)) {
    if (header.contains(element)) continue;
    const tone = element.closest<HTMLElement>("[data-tone]")?.dataset.tone;
    if (tone === "light" || tone === "dark" || tone === "violet") return tone;
  }
  return null;
}

/**
 * Site header. Transparent over the opening scene of each page, then blurred glass with a hairline
 * once the page scrolls. It takes the tone of the section underneath it: the reversed lockup on
 * Midnight, the white lockup on violet and the primary lockup on light grounds. Without JavaScript
 * the tone comes from the first section on the page (CSS :has), so it is right on first paint.
 *
 * One navigation list serves every width: inline from 960px up, and a disclosure menu below that.
 * Escape closes the menu and returns focus to its button.
 */
export function SiteHeader() {
  const pathname = usePathname();
  // The menu is tied to the page it was opened on, so following a link closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [tone, setTone] = useState<Tone | null>(null);
  const [scrolled, setScrolled] = useState(false);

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

  // Sample once per frame at most, on scroll and resize, and again after each navigation.
  useEffect(() => {
    const header = bar.current;
    if (!header) return;
    let frame = 0;
    const sample = () => {
      frame = 0;
      setScrolled(window.scrollY > 8);
      setTone(toneUnderHeader(header));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(sample); };
    sample();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // The product story changes its tone as its plate changes, without the page scrolling.
    const watcher = new MutationObserver(schedule);
    watcher.observe(document.getElementById("content") ?? document.body, { subtree: true, attributes: true, attributeFilter: ["data-tone"] });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      watcher.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pathname]);

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <header ref={bar} className="mkt-header" data-tone={tone ?? undefined} data-scrolled={scrolled || undefined} data-open={open || undefined}>
      <div className="mkt-container mkt-header__bar">
        <Link href="/" className="mkt-logo">
          {/* One lockup per ground; CSS shows the one that matches the header's tone. */}
          <span className="mkt-logo__img" data-for="light"><Logo colourway="primary" height={28} /></span>
          <span className="mkt-logo__img" data-for="dark"><Logo colourway="reversed" height={28} /></span>
          <span className="mkt-logo__img" data-for="violet"><Logo colourway="white" height={28} /></span>
        </Link>
        <button ref={button} type="button" className="mkt-menu-button"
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
            <TextLink href={AUTH_ROUTES.logIn} className="mkt-nav__link mkt-account__login">{mt("nav.logIn")}</TextLink>
            <CtaLink href={AUTH_ROUTES.signUp} size="sm" className="mkt-account__signup">{mt("nav.signUp")}</CtaLink>
          </div>
        </div>
      </div>
    </header>
  );
}
