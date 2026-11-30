import type { ReactNode } from "react";
import { mt } from "@/messages/marketing.en";

const ICON_PATHS = {
  // 24 px grid, 2 px margin, 1.75 px stroke, round caps and joins (brand icon rules).
  codes: "M6.5 10.5h11a1.5 1.5 0 011.5 1.5v6.5a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 015 18.5V12a1.5 1.5 0 011.5-1.5zM8.25 10.5V8a3.75 3.75 0 017.5 0v2.5M12 14.25v2",
  name: "M10 11.25a3.25 3.25 0 100-6.5 3.25 3.25 0 000 6.5zM4 19.5c.6-3.1 3-5 6-5 1.1 0 2.1.25 3 .7M14.75 18l2 2 3.75-4.25",
  cancel: "M8.5 6.5L4.5 10.5l4 4M4.5 10.5h9.75a5.25 5.25 0 010 10.5H12",
  info: "M12 20.25a8.25 8.25 0 100-16.5 8.25 8.25 0 000 16.5zM12 11v5.25M12 7.75v.01",
  arrow: "M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5",
  // One arrow up, one down: the two stacked currencies trade places.
  swap: "M8 4.5v15M4.25 8.25L8 4.5l3.75 3.75M16 19.5v-15M12.25 15.75L16 19.5l3.75-3.75",
} as const;

export type BrandIconName = keyof typeof ICON_PATHS;

/** An outline icon drawn to the brand rules, decorative: it always sits beside a label. */
export function BrandIcon({ name }: { name: BrandIconName }) {
  return (
    <svg className="mkt-icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON_PATHS[name]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A designed slot for compliance text the client supplies: neutral, titled, never a warning box. */
export function ImportantInfo({ id, children, level = 3 }: { id: string; children: ReactNode; level?: 2 | 3 }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section className="mkt-info" aria-labelledby={id}>
      <Heading id={id} className="mkt-info__title"><BrandIcon name="info" />{mt("info.title")}</Heading>
      <div className="mkt-info__body">{children}</div>
    </section>
  );
}

