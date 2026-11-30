import type { ReactNode } from "react";

/** The top of an inner page: its one h1 and a short lead. */
export function PageHead({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="mkt-container mkt-page-head">
      <h1 className="mkt-display">{title}</h1>
      <p className="mkt-lead">{lead}</p>
    </div>
  );
}

/** A titled section of an inner page: heading on the left, content on the right from 900px up. */
export function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="mkt-block" aria-labelledby={id}>
      <h2 id={id} className="mkt-block__title">{title}</h2>
      <div className="mkt-block__body">{children}</div>
    </section>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return <ul className="mkt-list">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}
