import type { ReactNode } from "react";
import { LogoSymbol } from "@/components/logo";
import { MediaImage } from "./media-image";
import type { ImageAsset } from "./media";

type HeroLook =
  | { image: ImageAsset; symbol?: never }
  /** Symbol-led: the oversized R on a colour field. midnight is dark, lilac is the light Soft Lilac field. */
  | { symbol: "midnight" | "lilac"; image?: never };

/**
 * The opening scene of an inner page: its one h1 and a short lead, set large over a photograph
 * (with a Midnight scrim where the type sits) or beside the oversized R symbol.
 */
export function PageHero({ title, lead, ...look }: { title: string; lead: string } & HeroLook) {
  const tone = look.symbol === "lilac" ? "light" : "dark";
  return (
    <section className="mkt-page-hero" data-variant={look.image ? "photo" : "symbol"} data-field={look.symbol} data-tone={tone} aria-labelledby="page-title">
      {look.image && (
        <div className="mkt-page-hero__media">
          <MediaImage asset={look.image} sizes="100vw" priority className="mkt-page-hero__img" />
          <div className="mkt-page-hero__scrim" aria-hidden="true" />
        </div>
      )}
      {look.symbol && <LogoSymbol decorative colour={look.symbol === "lilac" ? "violet" : "lilac"} size={640} className="mkt-page-hero__symbol" />}
      <div className="mkt-container mkt-page-hero__inner">
        <h1 id="page-title" className="mkt-page-hero__title">{title}</h1>
        <p className="mkt-page-hero__lead">{lead}</p>
      </div>
    </section>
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
