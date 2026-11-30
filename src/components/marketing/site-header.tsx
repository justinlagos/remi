"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { Icon } from "@/components/ui";
import { AUTH_ROUTES, PRIMARY_NAV } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";
import { CtaLink, TextLink } from "./cta-link";
import { MenuSheet } from "./menu-sheet";
import { useMediaQuery } from "./use-motion";

type Tone = "light" | "dark" | "violet";

/** Must match the breakpoint in marketing.css where the inline navigation gives way to the menu. */
const COMPACT = "(max-width: 959.98px)";

/**
 * The tone of whatever sits under the header's bottom edge, from the nearest data-tone ancestor.
 * The bottom edge, not the middle: a section that has just reached the header (after an anchor
 * jump its top lands there) sets the tone, rather than the last few pixels of the one before.
 */
function toneUnderHeader(header: HTMLElement): Tone | null {
  const x = Math.round(window.innerWidth / 2);
  const y = Math.max(0, header.getBoundingClientRect().bottom - 2);
  for (const element of document.elementsFromPoint(x, y)) {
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
 * From 960px the navigation is inline. Below that it is in a sheet (menu-sheet.tsx).
 */
export function SiteHeader() {
  const pathname = usePathname();
  // The menu is tied to the page it was opened on, so following a link closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const compact = useMediaQuery(COMPACT, false);
  // A sheet left open while the window widens past the breakpoint closes with it.
  const open = openOn === pathname && compact;
  const [bar, setBar] = useState<HTMLElement | null>(null);
  const [tone, setTone] = useState<Tone | null>(null);
  const [scrolled, setScrolled] = useState(false);

  // Sample once per frame at most, on scroll and resize, and again after each navigation.
  useEffect(() => {
    if (!bar) return;
    let frame = 0;
    const sample = () => {
      frame = 0;
      setScrolled(window.scrollY > 8);
      setTone(toneUnderHeader(bar));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(sample); };
    schedule();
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
  }, [bar, pathname]);

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <header ref={setBar} className="mkt-header" data-tone={tone ?? undefined} data-scrolled={scrolled || undefined}>
      <div className="mkt-container mkt-header__bar">
        <Link href="/" className="mkt-logo">
          {/* One lockup per ground; CSS shows the one that matches the header's tone. */}
          <span className="mkt-logo__img" data-for="light"><Logo colourway="primary" height={28} /></span>
          <span className="mkt-logo__img" data-for="dark"><Logo colourway="reversed" height={28} /></span>
          <span className="mkt-logo__img" data-for="violet"><Logo colourway="white" height={28} /></span>
        </Link>
        <MenuSheet open={open} onOpenChange={(next) => setOpenOn(next ? pathname : null)} isCurrent={isCurrent}
          trigger={<button type="button" className="mkt-menu-button"><Icon name="menu" />{mt("nav.menu")}</button>} />
        <div className="mkt-menu">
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
