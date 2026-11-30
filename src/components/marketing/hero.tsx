import { preload } from "react-dom";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";
import { AmbientVideo } from "./ambient-video";
import { CtaLink } from "./cta-link";
import { HeroChips } from "./hero-chips";
import { MediaImage } from "./media-image";
import { MEDIA, VIDEO } from "./media";

/** Below this width the hero shows the portrait still and no video. */
const VIDEO_FROM = 700;

/**
 * Landing hero: full-bleed video over its poster still, a Midnight scrim where the type sits,
 * the approved headline, one primary and one secondary action, and the example quote chips.
 * The still is the LCP element and is preloaded for both crops; the video never delays it.
 */
export function Hero() {
  preload(MEDIA.heroPoster.src, { as: "image", fetchPriority: "high", media: `(min-width: ${VIDEO_FROM}px)` });
  preload(MEDIA.heroPortrait.src, { as: "image", fetchPriority: "high", media: `(max-width: ${VIDEO_FROM - 0.02}px)` });

  return (
    <section className="mkt-hero" data-tone="dark" aria-labelledby="hero-title">
      <div className="mkt-hero__media">
        <MediaImage asset={MEDIA.heroPoster} portrait={MEDIA.heroPortrait} portraitBelow={VIDEO_FROM} sizes="100vw" priority className="mkt-hero__still" />
        <AmbientVideo video={VIDEO.hero} labels={{ pause: "video.hero.pause", play: "video.hero.play" }} enableQuery={`(min-width: ${VIDEO_FROM}px)`} className="mkt-hero__video" />
        <div className="mkt-hero__scrim" aria-hidden="true" />
      </div>
      <div className="mkt-container mkt-hero__inner">
        <div className="mkt-hero__copy">
          <h1 id="hero-title" className="mkt-hero__title">{mt("home.hero.title")}</h1>
          <p className="mkt-hero__lead">{mt("home.hero.lead")}</p>
          <div className="mkt-actions">
            <CtaLink href={AUTH_ROUTES.signUp} variant="light" size="lg">{mt("nav.signUp")}</CtaLink>
            <CtaLink href="/pricing" variant="glass" size="lg">{mt("home.hero.secondary")}</CtaLink>
          </div>
        </div>
        <HeroChips />
      </div>
    </section>
  );
}
