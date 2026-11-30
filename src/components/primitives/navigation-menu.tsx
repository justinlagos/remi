"use client";

import { NavigationMenu as NavigationMenuPrimitive } from "radix-ui";
import { useEffect, useRef, type ComponentProps } from "react";
import { cx } from "./use-open-state";

/**
 * Radix moves focus between a trigger and its panel through a hidden "focus proxy" placed after
 * the trigger: an aria-hidden span with tabindex="0". That is an aria-hidden element in the tab
 * order, which WCAG checks flag (axe: aria-hidden-focus). The proxy only needs programmatic focus
 * (Radix sends focus to it when Tab leaves either end of a panel), so it is taken out of the tab
 * order (tabindex="-1"), and the two moves it made by being tabbable are made here instead, by
 * focusing it from script, so Radix still runs its own entry (it restores the panel's tab order
 * and focuses the first or last item): Tab on an open trigger, and Shift+Tab from the item after
 * an open trigger.
 */
export function focusProxyOf(trigger: Element | null | undefined): HTMLElement | null {
  const next = trigger?.nextElementSibling;
  return next instanceof HTMLElement && next.getAttribute("aria-hidden") === "true" && next.hasAttribute("tabindex") ? next : null;
}

function useQuietFocusProxies() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const quiet = () => {
      for (const proxy of element.querySelectorAll<HTMLElement>('.nav-menu__list [aria-hidden="true"][tabindex="0"]')) proxy.tabIndex = -1;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.defaultPrevented) return;
      const list = element.querySelector(".nav-menu__list");
      const items = Array.from(list?.querySelectorAll<HTMLElement>(":scope > .nav-menu__item > :is(button, a)") ?? []);
      const index = items.indexOf(event.target as HTMLElement);
      if (index < 0) return;
      const trigger = event.shiftKey ? items[index - 1] : items[index];
      const proxy = trigger?.getAttribute("aria-expanded") === "true" ? focusProxyOf(trigger) : null;
      if (!proxy) return;
      event.preventDefault();
      proxy.focus();
    };
    quiet();
    const observer = new MutationObserver(quiet);
    observer.observe(element, { subtree: true, childList: true });
    element.addEventListener("keydown", onKeyDown);
    return () => {
      observer.disconnect();
      element.removeEventListener("keydown", onKeyDown);
    };
  }, []);
  return root;
}

/**
 * Site navigation with panels, on Radix NavigationMenu with shadcn/ui's anatomy (Root, List,
 * Item, Trigger, Content, Link, Viewport, Indicator), styled in primitives.css with the tokens.
 *
 * Radix gives the behaviour: a trigger opens its panel on hover (after `delayDuration`), on click
 * and from the keyboard (Enter, Space, ArrowDown); moving between triggers switches panels
 * without closing; Escape closes and returns focus to the trigger; Tab runs through the open
 * panel; aria-expanded and aria-controls are set. The viewport is one shared surface under the
 * bar that takes each panel's size (CSS variables), so it animates its height between menus.
 * There is no backdrop: the page stays as it is around the panel.
 */
export function NavigationMenu({ className, children, delayDuration = 80, skipDelayDuration = 300, ...props }: ComponentProps<typeof NavigationMenuPrimitive.Root>) {
  const root = useQuietFocusProxies();
  return (
    <NavigationMenuPrimitive.Root ref={root} data-slot="navigation-menu" delayDuration={delayDuration} skipDelayDuration={skipDelayDuration}
      className={cx("nav-menu", className)} {...props}>
      {children}
      <NavigationMenuViewport />
    </NavigationMenuPrimitive.Root>
  );
}

export function NavigationMenuList({ className, ...props }: ComponentProps<typeof NavigationMenuPrimitive.List>) {
  return <NavigationMenuPrimitive.List data-slot="navigation-menu-list" className={cx("nav-menu__list", className)} {...props} />;
}

export function NavigationMenuItem({ className, ...props }: ComponentProps<typeof NavigationMenuPrimitive.Item>) {
  return <NavigationMenuPrimitive.Item data-slot="navigation-menu-item" className={cx("nav-menu__item", className)} {...props} />;
}

/** A top item that opens a panel; a chevron turns as it opens. */
export function NavigationMenuTrigger({ className, children, ...props }: ComponentProps<typeof NavigationMenuPrimitive.Trigger>) {
  return (
    <NavigationMenuPrimitive.Trigger data-slot="navigation-menu-trigger" className={cx("nav-menu__trigger", className)} {...props}>
      {children}
      <svg className="nav-menu__chevron" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </NavigationMenuPrimitive.Trigger>
  );
}

export function NavigationMenuContent({ className, ...props }: ComponentProps<typeof NavigationMenuPrimitive.Content>) {
  return <NavigationMenuPrimitive.Content data-slot="navigation-menu-content" className={cx("nav-menu__content", className)} {...props} />;
}

/** A link inside the menu or a plain top item. Pass `asChild` to render the router's link. */
export function NavigationMenuLink({ className, ...props }: ComponentProps<typeof NavigationMenuPrimitive.Link>) {
  return <NavigationMenuPrimitive.Link data-slot="navigation-menu-link" className={cx("nav-menu__link", className)} {...props} />;
}

export function NavigationMenuViewport({ className, ...props }: ComponentProps<typeof NavigationMenuPrimitive.Viewport>) {
  return (
    <div className="nav-menu__viewport-wrap">
      <NavigationMenuPrimitive.Viewport data-slot="navigation-menu-viewport" className={cx("nav-menu__viewport", className)} {...props} />
    </div>
  );
}

export function NavigationMenuIndicator({ className, ...props }: ComponentProps<typeof NavigationMenuPrimitive.Indicator>) {
  return <NavigationMenuPrimitive.Indicator data-slot="navigation-menu-indicator" className={cx("nav-menu__indicator", className)} {...props} />;
}
