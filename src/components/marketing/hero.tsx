import { preload } from "react-dom";
import { mt } from "@/messages/marketing.en";
import { AmbientVideo } from "./ambient-video";
import { TextLink } from "./cta-link";
import { MediaImage } from "./media-image";
import { MEDIA, VIDEO } from "./media";
import { HeroQuote } from "./quote-calculator";

/** From this width the panel shows the landscape video; below it, the portrait still. */
const VIDEO_FROM = 900;

/**
 * Landing hero: the first question a visitor has ("how much will they get?") answered in the
 * first screen. A Soft Lilac panel: the approved headline across the top at display size, then
 * the lead, the quote card and the kitchen video in a framed panel (24 px radius, its top left
 * corner cut on the 50 degree angle). The quote card, the page's one calculator, overlaps the
 * video's left edge and is the primary action. On a phone: the headline, the quote card, then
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
          <p><TextLink href="#meet-remi" arrow>{mt("home.hero.secondary")}</TextLink></p>
        </div>
        <div className="mkt-hero__card"><HeroQuote /></div>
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
