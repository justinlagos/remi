"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Holds a wide table. When the table is wider than the screen it scrolls sideways inside
 * this region, and the region becomes focusable so keyboard users can scroll it too
 * (WCAG 2.1.1). It is not a tab stop when nothing overflows.
 */
export function TableWrap({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="bs-table-wrap" role="region" aria-label={label} tabIndex={scrolls ? 0 : undefined}>
      {children}
    </div>
  );
}
