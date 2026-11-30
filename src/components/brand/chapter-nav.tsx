"use client";

import { useEffect, useRef, useState } from "react";
import { brandEn } from "@/messages/brand.en";
import { CHAPTER_IDS, type ChapterId } from "./data";

/**
 * Sticky chapter navigation. Plain anchor links that work without JavaScript; once the page
 * has loaded, the chapter in view is marked with aria-current and, on narrow screens where
 * the list scrolls sideways, kept in view.
 */
export function ChapterNav() {
  const [current, setCurrent] = useState<ChapterId | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const sections = CHAPTER_IDS.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
      // The first chapter, in page order, with any part in the band below the header.
      const first = CHAPTER_IDS.find((id) => (visible.get(id) ?? 0) > 0);
      if (first) setCurrent(first);
    }, { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.01, 0.5, 1] });
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list || !current || list.scrollWidth <= list.clientWidth) return;
    const link = list.querySelector<HTMLElement>(`a[href="#${current}"]`);
    if (link) list.scrollTo({ left: link.offsetLeft - 16, behavior: "auto" });
  }, [current]);

  return (
    <nav className="bs-nav" aria-label={brandEn.nav.label}>
      <p className="bs-nav__title" aria-hidden="true">{brandEn.nav.label}</p>
      <ol className="bs-nav__list" ref={listRef}>
        {CHAPTER_IDS.map((id, index) => (
          <li key={id}>
            <a className="bs-nav__link" href={`#${id}`} aria-current={current === id ? "true" : undefined}>
              <span className="bs-nav__num num">{index + 1}</span>
              <span>{brandEn.chapters[id].name}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
