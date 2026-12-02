import { preload } from "react-dom";
import { mt } from "@/messages/marketing.en";
import { AmbientVideo } from "./ambient-video";
import { CtaLink, TextLink } from "./cta-link";
import { MediaImage } from "./media-image";
import { MEDIA, VIDEO } from "./media";
import { HeroTry } from "./hero-try";

/** From this width the panel shows the landscape video; below it, the portrait still. */
const VIDEO_FROM = 900;

/**
 * Landing hero: what Remi is, shown rather than described. The card opens on Remi answering an
 * example question, with the calculator one tap away for anyone who only wants the numbers. A Soft Lilac panel: the approved headline across the top at display size, then
 * the lead, the quote card and the kitchen video in a framed panel (24 px radius, its top left
 * corner cut on the 50 degree angle). The quote card, the page's one calculator, overlaps the
 * video's left edge. On a phone: the headline, the quote card, then
 * the portrait still.
 *
 * The still is the panel's first paint (preloaded for large screens, eager); the video fades in
 * over it once it plays. The card arrives along the diagonal in CSS, so it needs no JavaScript.
 */
export function Hero() {
  preload(MEDIA.heroPoster.src, { as: "image", fetchPriority: "high", media: `(min-width: ${VIDEO_FROM}px)` });

  return (
    <section className="mkt-hero" data-tone="light" aria-labelledby="hero-title">
      <div className="mkt-container mkt-hero__grid">
        <h1 id="hero-title" className="mkt-hero__title">{mt("home.hero.title")}</h1>
        <div className="mkt-hero__lead">
          <p>{mt("home.hero.lead")}</p>
          <p className="mkt-hero__actions">
            <CtaLink href="/register" arrow>{mt("home.hero.primary")}</CtaLink>
            <TextLink href="#how-sending" arrow className="mkt-link mkt-hero__more">{mt("home.hero.secondary")}</TextLink>
          </p>
        </div>
        <div className="mkt-hero__card"><HeroTry /></div>
        <div className="mkt-hero__panel">
          <MediaImage asset={MEDIA.heroPoster} portrait={MEDIA.heroPortrait} portraitBelow={VIDEO_FROM}
            sizes={`(min-width: ${VIDEO_FROM}px) 48vw, 100vw`} priority className="mkt-hero__still" />
          <AmbientVideo video={VIDEO.hero} labels={{ pause: "video.hero.pause", play: "video.hero.play" }}
            enableQuery={`(min-width: ${VIDEO_FROM}px)`} coverage={{ width: 0.5, height: 0.86 }} className="mkt-hero__video" />
        </div>
      </div>
    </section>
  );
}
