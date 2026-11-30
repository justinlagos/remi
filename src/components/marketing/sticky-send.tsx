"use client";

import { useEffect, useState } from "react";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";
import { CtaLink } from "./cta-link";

/**
 * Below 960px: a Send money button pinned to the foot of the screen once the page's first scene
 * has scrolled away, so the main action is always a thumb away. It steps aside again over the
 * footer and while the menu is open. Hidden, it is also out of the tab order and the
 * accessibility tree (visibility: hidden), so it never takes focus while it cannot be seen.
 */
export function StickySend({ suppressed, pathname }: { suppressed: boolean; pathname: string }) {
  const [past, setPast] = useState({ hero: false, footer: false });

  useEffect(() => {
    const hero = document.querySelector("#content > :first-child");
    const footer = document.querySelector(".mkt-footer");
    if (!hero) return;
    const observer = new IntersectionObserver((entries) => {
      setPast((previous) => {
        const next = { ...previous };
        for (const entry of entries) {
          if (entry.target === hero) next.hero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
          if (entry.target === footer) next.footer = entry.isIntersecting;
        }
        return next;
      });
    });
    observer.observe(hero);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, [pathname]);

  const shown = past.hero && !past.footer && !suppressed;
  return (
    <div className="mkt-sticky-send" data-shown={shown || undefined}>
      <CtaLink href={AUTH_ROUTES.signUp} size="lg" className="mkt-sticky-send__button">{mt("nav.sendMoney")}</CtaLink>
    </div>
  );
}
