"use client";

import type { ReactNode } from "react";
import { ErrorState } from "@/components/ui";
import type { Quote } from "@/lib/api";
import { currencyName, formatMoney, formatRate, formatTime } from "@/lib/format";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { t } from "@/messages/en";
import { mt, type MarketingKey } from "@/messages/marketing.en";
import { AmbientVideo } from "./ambient-video";
import { CtaLink, TextLink } from "./cta-link";
import { useExampleQuote, useLandingQuote } from "./example-quote";
import { Faq, type FaqItem } from "./faq";
import { MediaImage } from "./media-image";
import { MEDIA, VIDEO } from "./media";
import { EXAMPLE_RECIPIENT, EXAMPLE_RECIPIENTS } from "./phone-screens/example-data";
import { Figure, Rows, ScreenAvatar, quoteFigures } from "./phone-screens/screen-parts";
import { BrandIcon, ImportantInfo } from "./important-info";
import { Carousel } from "./carousel";
import { Placeholder } from "./placeholder";
import { destinationHref } from "./site-nav";

/* ---------- 2. product tiles ---------- */

function SendFragment() {
  const figures = quoteFigures(useExampleQuote().quote);
  return (
    <div className="mkt-scr__card">
      <div className="mkt-scr__card-head">
        <span className="mkt-scr__item-title">{mt("phone.transfer.title", { name: EXAMPLE_RECIPIENT.name })}</span>
        <span className="mkt-scr__badge"><span className="mkt-scr__dot" />{t("status.IN_PROGRESS")}</span>
      </div>
      <span className="mkt-scr__display"><Figure value={figures.send} width="9ch" /></span>
      <Rows rows={[{ label: t("tx.youSent"), value: figures.send }, { label: t("tx.theyGet"), value: figures.gets }]} />
    </div>
  );
}

function BalancesFragment() {
  const codes = useLandingQuote()?.currencies.data;
  return (
    <ul className="mkt-scr__list mkt-scr__card">
      {(codes ?? ["", "", ""]).slice(0, 3).map((code, index) => (
        <li key={code || index} className="mkt-scr__item">
          <span className="mkt-scr__avatar">{code || <span className="mkt-scr__skeleton" style={{ width: "2ch" }} />}</span>
          <span className="mkt-scr__item-body">
            <span className="mkt-scr__item-title">{code ? currencyName(code) : <span className="mkt-scr__skeleton" style={{ width: "10ch" }} />}</span>
            <span>{mt("home.products.balances.row", { code })}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function RecipientsFragment() {
  return (
    <ul className="mkt-scr__list mkt-scr__card">
      {EXAMPLE_RECIPIENTS.slice(0, 3).map((recipient, index) => (
        <li key={recipient.name} className="mkt-scr__item" data-selected={index === 0 || undefined}>
          <ScreenAvatar name={recipient.name} />
          <span className="mkt-scr__item-body">
            <span className="mkt-scr__item-title">{recipient.name}</span>
            <span>{recipient.bankName} {t("recipients.ending", { ending: recipient.accountEnding })} · {recipient.currency}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const TILES: { id: string; tone: "violet" | "midnight" | "lilac"; title: MarketingKey; body: MarketingKey; link: MarketingKey; href: string; screen: MarketingKey; fragment: () => ReactNode }[] = [
  { id: "send", tone: "violet", title: "home.products.send.title", body: "home.products.send.body", link: "home.products.send.link", href: "/send-money", screen: "home.steps.4.screen", fragment: () => <SendFragment /> },
  { id: "balances", tone: "midnight", title: "home.products.balances.title", body: "home.products.balances.body", link: "home.products.balances.link", href: "/help", screen: "home.products.balances.screen", fragment: () => <BalancesFragment /> },
  { id: "recipients", tone: "lilac", title: "home.products.recipients.title", body: "home.products.recipients.body", link: "home.products.recipients.link", href: "#how-sending", screen: "home.steps.1.screen", fragment: () => <RecipientsFragment /> },
];

/** The header's tone over each tile's surface. */
const TONE = { violet: "violet", midnight: "dark", lilac: "light" } as const;

/** What Remi does, as three tiles under the hero, each with a piece of the real screens. */
export function ProductTiles() {
  return (
    <section className="mkt-scene mkt-tiles" data-tone="light" aria-labelledby="products-title">
      <div className="mkt-container">
        <div className="mkt-head" data-align="center">
          <h2 id="products-title" className="mkt-section-title">{mt("home.products.title")}</h2>
        </div>
        <Carousel label={mt("home.products.title")} className="mkt-tiles__grid">
          {TILES.map((tile) => (
            <li key={tile.id} className="mkt-tile" data-tile={tile.id} data-tone={TONE[tile.tone]} data-surface={tile.tone}>
              <div className="mkt-tile__text">
                <h3 className="mkt-tile__title">{mt(tile.title)}</h3>
                <p>{mt(tile.body)}</p>
                <p><TextLink href={tile.href} className="mkt-link mkt-tile__link" arrow>{mt(tile.link)}</TextLink></p>
              </div>
              <div className="mkt-tile__fragment mkt-scr" role="img" aria-label={mt(tile.screen)}>
                <div aria-hidden="true">{tile.fragment()}</div>
              </div>
            </li>
          ))}
        </Carousel>
      </div>
    </section>
  );
}

/* ---------- 4. every number before you pay ---------- */

type Callout = { key: string; label: string; value: ReactNode; note: MarketingKey; size?: "lg"; parts?: { label: string; value: string }[] };

function callouts(quote: Quote | null): Callout[] {
  const figures = quoteFigures(quote);
  return [
    { key: "fee", label: mt("calc.fee"), value: <Figure value={figures.fee} />, note: "pricing.how.fee.body", parts: figures.feeItems },
    { key: "rate", label: mt("calc.rate"), value: <Figure value={quote ? mt("calc.rateValue", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency }) : null} width="12ch" />, note: "pricing.how.rate.body" },
    { key: "gets", label: t("send.amount.to"), value: <Figure value={quote ? formatMoney({ amount: quote.targetAmount, currency: quote.targetCurrency }) : null} width="12ch" />, note: "pricing.how.total.body", size: "lg" },
    { key: "held", label: mt("calc.heldLabel"), value: <Figure value={quote ? formatTime(quote.expiresAt) : null} width="5ch" />, note: "home.anatomy.held" },
    { key: "arrival", label: mt("calc.arrival"), value: <Figure value={figures.arrival} width="12ch" />, note: "faq.arrival.a" },
  ];
}

/**
 * The quote, line by line: the same quote the hero card shows (one state for the page), with a
 * note beside each line. Every value comes from the API; nothing here is computed.
 */
export function QuoteAnatomy() {
  const state = useLandingQuote();
  const quote = state?.current ?? null;
  const empty = state && !state.pending && !quote;
  return (
    <section className="mkt-scene mkt-anatomy" data-tone="light" aria-labelledby="anatomy-title">
      <div className="mkt-container mkt-anatomy__grid">
        <div className="mkt-anatomy__intro">
          <h2 id="anatomy-title" className="mkt-section-title">{mt("home.anatomy.title")}</h2>
          <p className="mkt-lead">{mt("home.anatomy.lead")}</p>
          {quote && <p className="mkt-anatomy__pair">{t("send.amount.from")} <strong>{formatMoney({ amount: quote.sourceAmount, currency: quote.sourceCurrency })}</strong></p>}
        </div>
        {empty ? <p className="mkt-anatomy__empty">{state.status}</p> : (
          <ol className="mkt-anatomy__list" data-stale={state?.pending && quote ? "true" : undefined}>
            {callouts(quote).map((callout, index) => (
              <li key={callout.key} className="mkt-anatomy__row" data-callout={callout.key} data-size={callout.size}>
                <span className="mkt-anatomy__num" aria-hidden="true">{index + 1}</span>
                <div className="mkt-anatomy__line">
                  <span className="mkt-anatomy__label">{callout.label}</span>
                  <span className="mkt-anatomy__value">{callout.value}</span>
                  {callout.parts?.map((part) => (
                    <span key={part.label} className="mkt-anatomy__part"><span>{part.label}</span><span>{part.value}</span></span>
                  ))}
                </div>
                <p className="mkt-anatomy__note">{mt(callout.note)}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

/* ---------- 5. where you can send, and the UK to Nigeria band ---------- */

export function Corridors() {
  const currencies = useLandingQuote()?.currencies;
  const codes = currencies?.data;
  return (
    <section className="mkt-scene mkt-corridors" data-tone="light" aria-labelledby="corridors-title">
      <div className="mkt-container">
        <div className="mkt-head mkt-corridors__head" data-align="center">
          <h2 id="corridors-title" className="mkt-section-title">{mt("home.corridors.title")}</h2>
          <p className="mkt-lead">{mt("home.corridors.lead")}</p>
        </div>
        {currencies?.error ? <ErrorState error={new Error(mt("calc.currenciesError"))} onRetry={currencies.reload} /> : !codes ? (
          <>
            <p role="status" className="sr-only">{mt("home.corridors.loading")}</p>
            <ul className="mkt-pills" aria-hidden="true">{[0, 1, 2, 3].map((index) => <li key={index} className="mkt-pill mkt-pill--skeleton" />)}</ul>
          </>
        ) : codes.length === 0 ? <p>{mt("home.corridors.empty")}</p> : (
          <ul className="mkt-pills" aria-label={mt("home.corridors.label")}>
            {codes.map((code) => (
              <li key={code}>
                <TextLink href={destinationHref(code)} className="mkt-pill"><span className="mkt-pill__code">{code}</span>{currencyName(code)}</TextLink>
              </li>
            ))}
          </ul>
        )}
        <figure className="mkt-band" aria-label={mt("home.people.label")}>
          <p className="mkt-band__line">{mt("brand.line")} {mt("home.people.lead")}</p>
          <div className="mkt-band__frames">
            <div className="mkt-band__side" data-side="sender">
              <MediaImage asset={MEDIA.senderBus} sizes="(min-width: 900px) 60vw, 100vw" className="mkt-band__img" />
            </div>
            <div className="mkt-band__side" data-side="recipient">
              <MediaImage asset={VIDEO.recipient.poster} sizes="(min-width: 900px) 60vw, 100vw" className="mkt-band__img" />
              <AmbientVideo video={VIDEO.recipient} labels={{ pause: "video.recipient.pause", play: "video.recipient.play" }}
                coverage={{ width: 0.6, height: 0.6 }} className="mkt-band__video" />
            </div>
          </div>
          {/* One line under each photo: the sender's at its left edge, the recipient's at the foot of the seam. */}
          <figcaption className="mkt-band__captions">
            <span data-side="sender">{mt("place.manchester")}</span>
            <span data-side="recipient">{mt("place.abuja")}</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

/* ---------- 6. safety ---------- */

const SAFETY = [
  { icon: "codes", title: "home.security.codes.title", body: "home.security.codes.body" },
  { icon: "name", title: "home.security.name.title", body: "home.security.name.body" },
  { icon: "cancel", title: "home.security.cancel.title", body: "faq.cancel.a" },
] satisfies { icon: "codes" | "name" | "cancel"; title: MarketingKey; body: MarketingKey }[];

export function Safety() {
  return (
    <section className="mkt-scene mkt-safety" data-tone="light" aria-labelledby="safety-title">
      <div className="mkt-container">
        <div className="mkt-head mkt-safety__head" data-align="center">
          <h2 id="safety-title" className="mkt-section-title">{mt("home.security.title")}</h2>
          <p className="mkt-lead">{mt("home.security.lead")}</p>
        </div>
        <Carousel label={mt("home.security.title")} className="mkt-safety__tiles">
          {SAFETY.map((tile) => (
            <li key={tile.title} className="mkt-safety__tile">
              <span className="mkt-safety__icon"><BrandIcon name={tile.icon} /></span>
              <h3>{mt(tile.title)}</h3>
              <p>{mt(tile.body)}</p>
            </li>
          ))}
        </Carousel>
        <div className="mkt-safety__foot">
          <ImportantInfo id="safety-info-title">
            <Placeholder tone="quiet" text={[mt("security.protection.placeholder"), mt("home.products.balances.placeholder")]} />
          </ImportantInfo>
          <p><TextLink href="/security" arrow>{mt("home.security.link")}</TextLink></p>
        </div>
      </div>
    </section>
  );
}

/* ---------- 7. help teaser ---------- */

const TOP_QUESTIONS: FaqItem[] = [
  { q: "faq.howToSend.q", a: "faq.howToSend.a" },
  { q: "faq.cost.q", a: "faq.cost.a" },
  { q: "faq.arrival.q", a: "faq.arrival.a" },
];

export function HelpTeaser() {
  return (
    <section className="mkt-scene mkt-help" data-tone="light" aria-labelledby="help-title">
      <div className="mkt-container mkt-help__grid">
        <div className="mkt-help__head">
          <h2 id="help-title" className="mkt-section-title">{mt("home.help.title")}</h2>
          <p><TextLink href="/help" arrow>{mt("home.help.link")}</TextLink></p>
        </div>
        <Faq items={TOP_QUESTIONS} />
      </div>
    </section>
  );
}

/* ---------- 8. close ---------- */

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
        <CtaLink href={AUTH_ROUTES.signUp} variant="lime" size="lg" arrow>{mt("nav.signUp")}</CtaLink>
      </div>
    </section>
  );
}
