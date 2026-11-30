import { LogoSymbol } from "@/components/logo";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { mt, type MarketingKey } from "@/messages/marketing.en";
import { AmbientVideo } from "./ambient-video";
import { CtaLink, TextLink } from "./cta-link";
import { MEDIA, VIDEO } from "./media";
import { PhotoFrame } from "./photo-frame";
import { Placeholder } from "./placeholder";
import { QuoteCalculator } from "./quote-calculator";

/** The calculator on a Soft Lilac field, with the oversized R as its one graphic device. */
export function CalculatorScene() {
  return (
    <div className="mkt-scene mkt-calc-scene" data-tone="light">
      <LogoSymbol decorative colour="lilac" size={640} className="mkt-calc-scene__symbol" />
      <div className="mkt-container mkt-calc-scene__inner">
        <QuoteCalculator />
      </div>
    </div>
  );
}

const PAIRS = [
  { layout: "a", sender: { asset: MEDIA.senderBus, place: "place.manchester" }, recipient: { video: true, place: "place.abuja" } },
  { layout: "b", sender: { asset: MEDIA.senderKitchenEvening, place: "place.birmingham" }, recipient: { asset: MEDIA.familySofa, place: "place.lagos" } },
  { layout: "c", sender: { asset: MEDIA.senderBridge, place: "place.london" }, recipient: { asset: MEDIA.marketTrader, place: "place.lagos" } },
] as const;

/**
 * People sending in the UK beside people receiving in Nigeria. Captions are places only:
 * no names, no quotes, no testimonials. Every photo is a placeholder (see media.ts).
 */
export function People() {
  return (
    <section className="mkt-scene mkt-people" data-tone="light" aria-labelledby="people-title">
      <div className="mkt-container">
        <header className="mkt-people__head">
          <h2 id="people-title" className="mkt-people__title">{mt("brand.line")}</h2>
          <p className="mkt-people__lead">{mt("home.people.lead")}</p>
        </header>
        <ul className="mkt-people__pairs" aria-label={mt("home.people.label")}>
          {PAIRS.map((pair) => (
            <li key={pair.layout} className="mkt-pair" data-layout={pair.layout}>
              <PhotoFrame asset={pair.sender.asset} caption={mt(pair.sender.place as MarketingKey)} className="mkt-pair__sender"
                sizes="(min-width: 900px) 40vw, 100vw" />
              {"video" in pair.recipient ? (
                <PhotoFrame asset={VIDEO.recipient.poster} caption={mt(pair.recipient.place)} className="mkt-pair__recipient"
                  sizes="(min-width: 900px) 55vw, 100vw">
                  <AmbientVideo video={VIDEO.recipient} labels={{ pause: "video.recipient.pause", play: "video.recipient.play" }} coverage={{ width: 0.55, height: 0.5 }} className="mkt-frame__video" />
                </PhotoFrame>
              ) : (
                <PhotoFrame asset={pair.recipient.asset} caption={mt(pair.recipient.place)} className="mkt-pair__recipient"
                  sizes="(min-width: 900px) 40vw, 100vw" />
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const FEATURES = [
  { title: "home.products.send.title", body: "home.products.send.body" },
  { title: "home.products.balances.title", body: "home.products.balances.body" },
  { title: "home.products.recipients.title", body: "home.products.recipients.body" },
] satisfies { title: MarketingKey; body: MarketingKey }[];

export function Products() {
  return (
    <section className="mkt-scene mkt-products" data-tone="light" aria-labelledby="products-title">
      <div className="mkt-container mkt-products__grid">
        <div className="mkt-products__intro">
          <h2 id="products-title" className="mkt-title">{mt("home.products.title")}</h2>
          <p className="mkt-lead">{mt("home.products.lead")}</p>
        </div>
        <PhotoFrame asset={MEDIA.detailTable} sizes="(min-width: 900px) 50vw, 100vw" className="mkt-products__photo" />
        <ul className="mkt-products__list">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="mkt-feature">
              <h3 className="mkt-feature__title">{mt(feature.title)}</h3>
              <p>{mt(feature.body)}</p>
              {feature.title === "home.products.send.title" && <p><TextLink href="/send-money">{mt("home.products.send.link")}</TextLink></p>}
              {feature.title === "home.products.balances.title" && <Placeholder text={mt("home.products.balances.placeholder")} />}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const SAFETY = [
  { title: "home.security.codes.title", body: "home.security.codes.body" },
  { title: "home.security.pause.title", body: "home.security.pause.body" },
  { title: "home.security.check.title", body: "home.security.check.body" },
] satisfies { title: MarketingKey; body: MarketingKey }[];

export function Safety() {
  return (
    <section className="mkt-scene mkt-safety" data-tone="light" aria-labelledby="safety-title">
      <div className="mkt-container">
        <div className="mkt-safety__head">
          <h2 id="safety-title" className="mkt-title">{mt("home.security.title")}</h2>
          <p className="mkt-lead">{mt("home.security.lead")}</p>
        </div>
        <ul className="mkt-points">
          {SAFETY.map((point) => (
            <li key={point.title} className="mkt-point">
              <h3>{mt(point.title)}</h3>
              <p>{mt(point.body)}</p>
            </li>
          ))}
        </ul>
        <div className="mkt-safety__foot">
          <p><TextLink href="/security">{mt("home.security.link")}</TextLink></p>
          <Placeholder text={mt("security.protection.placeholder")} />
        </div>
      </div>
    </section>
  );
}

/** Directional rhythm: four bands on the 50 degree diagonal, light to deep. Decorative. */
export function Bands({ className }: { className?: string }) {
  return (
    <div className={["mkt-bands", className].filter(Boolean).join(" ")} aria-hidden="true">
      {[1, 2, 3, 4].map((band) => <span key={band} className="mkt-bands__band" data-band={band} />)}
    </div>
  );
}

/** The closing scene: Midnight, the bands, and the page's one Signal Lime action. */
export function Closing() {
  return (
    <section className="mkt-scene mkt-closing" data-tone="dark" aria-labelledby="cta-title">
      <Bands className="mkt-closing__bands" />
      <div className="mkt-container mkt-closing__inner">
        <h2 id="cta-title" className="mkt-closing__title">{mt("home.cta.title")}</h2>
        <p className="mkt-lead">{mt("home.cta.body")}</p>
        <CtaLink href={AUTH_ROUTES.signUp} variant="lime" size="lg">{mt("nav.signUp")}</CtaLink>
      </div>
    </section>
  );
}
