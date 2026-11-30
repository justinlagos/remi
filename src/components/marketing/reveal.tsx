"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Wrapper for the diagonal reveal on photographs.
 *
 * Where the browser supports scroll-driven animations (animation-timeline: view()), the reveal is
 * pure CSS and this component only renders its box. Elsewhere it falls back to an
 * IntersectionObserver: the box is marked "waiting" once JavaScript runs and "shown" when it comes
 * into view, and CSS transitions between the two. With JavaScript off nothing is hidden.
 * With reduced motion CSS shows everything at once.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"waiting" | "shown" | undefined>(undefined);

  useEffect(() => {
    const element = box.current;
    if (!element || CSS.supports("animation-timeline: view()")) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setState("shown");
        observer.disconnect();
      } else {
        setState((current) => current ?? "waiting");
      }
    }, { rootMargin: "0px 0px -12% 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <div ref={box} className={className} data-reveal={state}>{children}</div>;
}
