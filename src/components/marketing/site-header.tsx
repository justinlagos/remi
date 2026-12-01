"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Logo } from "@/components/logo";
import { focusProxyOf, NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger } from "@/components/primitives";
import { Icon } from "@/components/ui";
import { api } from "@/lib/api";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { useQuery } from "@/lib/use-query";
import { mt } from "@/messages/marketing.en";
import { CtaLink, TextLink } from "./cta-link";
import { MenuSheet } from "./menu-sheet";
import { Destinations, FeaturedCard, LinkList, type Currencies, type WrapLink } from "./nav-parts";
import { isCurrentHref, NAV_LINKS, NAV_PANELS, targetsOf, type NavPanel } from "./site-nav";
import { StickySend } from "./sticky-send";
import { REDUCED_MOTION, useMediaQuery } from "./use-motion";

type Tone = "light" | "dark" | "violet";

/** Must match the breakpoint in marketing.css where the inline navigation gives way to the menu. */
const COMPACT = "(max-width: 959.98px)";

/** How far the page must travel down, in one go, before the header steps out of the way. */
const HIDE_AFTER = 80;

/** A scroll counts as the person's own for this long after a wheel, touch or key input. */
const USER_SCROLL_WINDOW = 700;

/**
 * Radix closes a panel 150 ms after the pointer leaves it. Hover menus feel calmer at about
 * 200 ms, so a close that comes from the pointer (not a key or a click) waits this much longer.
 */
const POINTER_CLOSE_EXTRA = 50;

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

/** Desktop panel links: Radix's link, so choosing one closes the menu, around the router's link. */
const panelWrap: WrapLink = ({ key, href, current, className, children }) => (
  <NavigationMenuLink key={key} asChild active={current}>
    <Link href={href} className={className}>{children}</Link>
  </NavigationMenuLink>
);

function PanelBody({ panel, pathname, currencies }: { panel: NavPanel; pathname: string; currencies: Currencies }) {
  const linksId = `nav-${panel.id}-links`;
  const destinationsId = `nav-${panel.id}-destinations`;
  return (
    <div className="mkt-container mkt-panel" data-panel={panel.id}>
      <FeaturedCard panel={panel} wrap={panelWrap} />
      <div className="mkt-panel__col" data-col="links">
        <p id={linksId} className="mkt-panel__label">{mt(panel.id === "send" ? "nav.features" : "nav.account")}</p>
        <LinkList links={panel.links} pathname={pathname} wrap={panelWrap} labelledBy={linksId} />
      </div>
      {panel.destinations && (
        <div className="mkt-panel__col" data-col="destinations">
          <p id={destinationsId} className="mkt-panel__label">{mt("nav.destinations")}</p>
          <Destinations currencies={currencies} wrap={panelWrap} labelledBy={destinationsId} />
        </div>
      )}
    </div>
  );
}

/**
 * Site header. At the top of a page it sits on the white ground above the first panel; once the
 * page scrolls it turns to blurred glass with a hairline and takes the tone of the section under
 * it (the reversed lockup on Midnight, the white lockup on violet, the primary lockup on light
 * grounds).
 *
 * From 960px: two panels on Radix NavigationMenu (Send money, Your account), then Pricing and
 * Help, then Log in and Sign up. Hover opens a panel after 80 ms and moving between the two
 * switches panels without closing; click, Enter, Space and ArrowDown open one; Escape closes it
 * and returns focus. While a panel is open the bar is solid white and joins the panel.
 *
 * Scrolling down by 80 px in one go moves the bar out of the way; any scroll up brings it back.
 * Only the person's own scrolling hides it (wheel, touch or keys), never a jump to a link. It
 * never hides while a panel or the phone menu is open, while keyboard focus is inside it, or
 * with reduced motion. Below 960px the navigation is in a sheet (menu-sheet.tsx), and a Send money
 * button waits at the foot of the screen once the first scene has scrolled away (sticky-send.tsx).
 */
export function SiteHeader() {
  const pathname = usePathname();
  const compact = useMediaQuery(COMPACT, false);
  const reduced = useMediaQuery(REDUCED_MOTION, false);
  // Both menus are tied to the page they were opened on, so following a link closes them.
  const [sheetOn, setSheetOn] = useState<string | null>(null);
  const [panel, setPanel] = useState<{ value: string; path: string }>({ value: "", path: "" });
  const sheetOpen = sheetOn === pathname && compact; // a sheet left open as the window widens closes
  const menu = panel.path === pathname && !compact ? panel.value : "";
  const [bar, setBar] = useState<HTMLElement | null>(null);
  const [tone, setTone] = useState<Tone | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  // The currencies money can be sent to, in the backend's corridor order.
  const currencies = useQuery(() => api.getCorridors().then(targetsOf), []);

  // A close the pointer caused waits a little longer; one from a key or a click is immediate.
  const lastDirect = useRef(0);
  const closeTimer = useRef(0);
  // Only the person's own scrolling hides the bar (wheel, touch, keys), never a jump to a link.
  const lastScrollInput = useRef(-Infinity);
  useEffect(() => {
    const direct = () => { lastDirect.current = performance.now(); };
    const scrolling = () => { lastScrollInput.current = performance.now(); };
    const key = () => { direct(); scrolling(); };
    document.addEventListener("pointerdown", direct, true);
    document.addEventListener("keydown", key, true);
    window.addEventListener("wheel", scrolling, { passive: true });
    window.addEventListener("touchmove", scrolling, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", direct, true);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("wheel", scrolling);
      window.removeEventListener("touchmove", scrolling);
      window.clearTimeout(closeTimer.current);
    };
  }, []);
  const onMenuChange = (value: string) => {
    window.clearTimeout(closeTimer.current);
    if (value === "" && performance.now() - lastDirect.current > 100) {
      closeTimer.current = window.setTimeout(() => setPanel({ value: "", path: pathname }), POINTER_CLOSE_EXTRA);
      return;
    }
    setPanel({ value, path: pathname });
  };

  // ArrowDown on a closed trigger opens its panel and moves into it, as on a menu button. (Radix
  // opens on Enter and Space, and uses ArrowDown only to enter a panel that is already open.)
  // Focus goes in from the trigger, so Radix's proxy sees the trigger as where it came from.
  const openWithArrow = (event: KeyboardEvent<HTMLButtonElement>, id: string) => {
    if (event.key !== "ArrowDown" || menu === id) return;
    event.preventDefault();
    const button = event.currentTarget;
    setPanel({ value: id, path: pathname });
    // Into the panel through Radix's own entry (its focus proxy), once the panel is there.
    let tries = 0;
    const enter = () => {
      const proxy = focusProxyOf(button);
      if (proxy && document.querySelector(`.mkt-panel[data-panel="${id}"]`)) proxy.focus();
      else if (++tries < 20) requestAnimationFrame(enter);
    };
    requestAnimationFrame(enter);
  };

  // Hidden only while scrolling down, and never while it holds something the person is using.
  const pinned = menu !== "" || sheetOpen || focusInside || reduced;
  const pinnedRef = useRef(pinned);
  useEffect(() => { pinnedRef.current = pinned; }, [pinned]);

  // Sample once per frame at most, on scroll and resize, and again after each navigation.
  useEffect(() => {
    if (!bar) return;
    let frame = 0;
    let lastY = window.scrollY;
    let travelled = 0;
    const sample = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;
      travelled = delta > 0 ? travelled + delta : 0;
      setScrolled(y > 8);
      setTone(toneUnderHeader(bar));
      const byHand = performance.now() - lastScrollInput.current < USER_SCROLL_WINDOW;
      if (pinnedRef.current || y <= bar.offsetHeight || delta < 0) setHidden(false);
      else if (travelled >= HIDE_AFTER && byHand) setHidden(true);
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

  const shownTone: Tone | null = menu ? "light" : tone;
  // A panel is marked when you are on one of its pages, unless that page has its own top item.
  const ownItem = NAV_LINKS.some((link) => isCurrentHref(pathname, link.href));
  const panelIsCurrent = (item: NavPanel) => !ownItem && item.links.some((link) => isCurrentHref(pathname, link.href));

  return (
    <header ref={setBar} className="mkt-header" data-tone={shownTone ?? undefined} data-scrolled={scrolled || undefined}
      data-hidden={(hidden && !pinned) || undefined} data-menu={menu || undefined}
      // Keyboard focus only: a link clicked with the mouse keeps focus, and must not pin the bar.
      onFocus={(event) => setFocusInside(event.target.matches(":focus-visible"))}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusInside(false); }}>
      <div className="mkt-header__surface">
        <div className="mkt-container mkt-header__bar">
          <Link href="/" className="mkt-logo">
            {/* One lockup per ground; CSS shows the one that matches the header's tone. */}
            <span className="mkt-logo__img" data-for="light"><Logo colourway="primary" height={28} /></span>
            <span className="mkt-logo__img" data-for="dark"><Logo colourway="reversed" height={28} /></span>
            <span className="mkt-logo__img" data-for="violet"><Logo colourway="white" height={28} /></span>
          </Link>
          <NavigationMenu value={menu} onValueChange={onMenuChange} aria-label={mt("nav.label")} className="mkt-nav">
            <NavigationMenuList>
              {NAV_PANELS.map((item) => (
                <NavigationMenuItem key={item.id} value={item.id}>
                  <NavigationMenuTrigger data-current={panelIsCurrent(item) || undefined} onKeyDown={(event) => openWithArrow(event, item.id)}>{mt(item.label)}</NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <PanelBody panel={item} pathname={pathname} currencies={currencies} />
                  </NavigationMenuContent>
                </NavigationMenuItem>
              ))}
              {NAV_LINKS.map((link) => (
                <NavigationMenuItem key={link.href}>
                  <NavigationMenuLink asChild active={isCurrentHref(pathname, link.href)}>
                    <Link href={link.href}>{mt(link.label)}</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
              ))}
            </NavigationMenuList>
          </NavigationMenu>
          <div className="mkt-account">
            <TextLink href={AUTH_ROUTES.logIn} className="mkt-account__login">{mt("nav.logIn")}</TextLink>
            <CtaLink href={AUTH_ROUTES.signUp} className="mkt-account__signup">{mt("nav.signUp")}</CtaLink>
          </div>
          <MenuSheet open={sheetOpen} onOpenChange={(next) => setSheetOn(next ? pathname : null)} pathname={pathname} currencies={currencies}
            trigger={<button type="button" className="mkt-menu-button"><Icon name="menu" />{mt("nav.menu")}</button>} />
        </div>
      </div>
      {compact && <StickySend suppressed={sheetOpen} pathname={pathname} />}
    </header>
  );
}
