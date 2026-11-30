import type { ReactNode } from "react";
import { brandEn } from "@/messages/brand.en";
import { chapterNumber, type ChapterId } from "./data";

/**
 * Building blocks shared by the web page and the print deck.
 * Web: chapter h2, section h3, item h4. Deck: the slide title is the heading, and item
 * titles render as paragraphs so the PDF bookmarks stay at chapter and slide level.
 */
export type ItemTag = "h3" | "h4" | "p";

export function ItemTitle({ as: Tag = "h4", children, className }: { as?: ItemTag; children: ReactNode; className?: string }) {
  return <Tag className={["bs-item__title", className].filter(Boolean).join(" ")}>{children}</Tag>;
}

export function Chapter({ id, children }: { id: ChapterId; children: ReactNode }) {
  const copy = brandEn.chapters[id];
  return (
    <section id={id} className="bs-chapter" aria-labelledby={`${id}-title`} data-chapter={id}>
      <header className="bs-chapter__head">
        <h2 id={`${id}-title`} className="bs-chapter__name">
          <span className="bs-chapter__num">{chapterNumber(id)}</span> {copy.name}
        </h2>
        <p className="bs-chapter__title">{copy.title}</p>
        <p className="bs-chapter__lead">{copy.lead}</p>
      </header>
      {children}
    </section>
  );
}

export function Section({ title, lead, children, id, wide }: { title: string; lead?: string; children?: ReactNode; id?: string; wide?: boolean }) {
  return (
    <div className={["bs-section", wide && "bs-section--wide"].filter(Boolean).join(" ")} id={id}>
      <h3 className="bs-section__title">{title}</h3>
      {lead && <p className="bs-section__lead">{lead}</p>}
      {children}
    </div>
  );
}

export function Rules({ items, tone, className }: { items: readonly string[]; tone?: "do" | "avoid"; className?: string }) {
  return (
    <ul className={["bs-rules", tone && `bs-rules--${tone}`, className].filter(Boolean).join(" ")}>
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

export function Figure({ caption, children, className }: { caption: string; children: ReactNode; className?: string }) {
  return (
    <figure className={["bs-figure", className].filter(Boolean).join(" ")}>
      {children}
      <figcaption className="bs-caption">{caption}</figcaption>
    </figure>
  );
}

export function Item({ title, body, as, children, className }: { title: string; body?: string; as?: ItemTag; children?: ReactNode; className?: string }) {
  return (
    <div className={["bs-item", className].filter(Boolean).join(" ")}>
      <ItemTitle as={as}>{title}</ItemTitle>
      {body && <p className="bs-item__body">{body}</p>}
      {children}
    </div>
  );
}

/** A small cross or tick that marks an example as incorrect or correct, with words. */
export function Verdict({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`bs-verdict bs-verdict--${ok ? "ok" : "no"}`}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        {ok
          ? <path d="M5 8.25l2 2 4-4.5" fill="none" className="bs-verdict__mark" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          : <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" fill="none" className="bs-verdict__mark" strokeWidth="1.75" strokeLinecap="round" />}
      </svg>
      {label}
    </span>
  );
}
