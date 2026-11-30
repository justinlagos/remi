import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BalancesArt, RecipientsArt, SendArt } from "@/components/marketing/art";
import { CtaLink, TextLink } from "@/components/marketing/cta-link";
import { Placeholder } from "@/components/marketing/placeholder";
import { QuoteCalculator } from "@/components/marketing/quote-calculator";
import { AUTH_ROUTES, pageMetadata } from "@/lib/marketing-site";
import { mt, type MarketingKey } from "@/messages/marketing.en";

export const metadata: Metadata = pageMetadata({ path: "/", title: mt("home.meta.title"), description: mt("home.meta.description") });

const STEPS = [
  { title: "home.steps.1.title", body: "home.steps.1.body" },
  { title: "home.steps.2.title", body: "home.steps.2.body" },
  { title: "home.steps.3.title", body: "home.steps.3.body" },
] satisfies { title: MarketingKey; body: MarketingKey }[];

const SAFETY = [
  { title: "home.security.codes.title", body: "home.security.codes.body" },
  { title: "home.security.pause.title", body: "home.security.pause.body" },
  { title: "home.security.check.title", body: "home.security.check.body" },
] satisfies { title: MarketingKey; body: MarketingKey }[];

function Feature({ art, title, body, children }: { art: ReactNode; title: MarketingKey; body: MarketingKey; children?: ReactNode }) {
  return (
    <li className="mkt-feature">
      {art}
      <div className="mkt-feature__body">
        <h3 className="mkt-feature__title">{mt(title)}</h3>
        <p>{mt(body)}</p>
        {children}
      </div>
    </li>
  );
}

export default function LandingPage() {
  return (
    <>
      <section className="mkt-hero" aria-labelledby="hero-title">
        <div className="mkt-container">
          <div className="mkt-hero__grid">
            <h1 id="hero-title" className="mkt-display">{mt("home.hero.title")}</h1>
            <div className="mkt-hero__aside">
              <p className="mkt-lead">{mt("home.hero.lead")}</p>
              <div className="cluster">
                <CtaLink href={AUTH_ROUTES.signUp}>{mt("nav.signUp")}</CtaLink>
                <CtaLink href="/pricing" variant="neutral">{mt("home.hero.secondary")}</CtaLink>
              </div>
            </div>
          </div>
          <QuoteCalculator />
        </div>
      </section>

      <section className="mkt-section mkt-section--tint" aria-labelledby="steps-title">
        <div className="mkt-container">
          <h2 id="steps-title" className="mkt-title">{mt("home.steps.title")}</h2>
          <ol className="mkt-steps">
            {STEPS.map((step, index) => (
              <li key={step.title} className="mkt-step">
                <span className="mkt-step__num" aria-hidden="true">{index + 1}</span>
                <h3 className="mkt-step__title">{mt(step.title)}</h3>
                <p>{mt(step.body)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mkt-section" aria-labelledby="products-title">
        <div className="mkt-container mkt-split">
          <div className="mkt-split__intro">
            <h2 id="products-title" className="mkt-title">{mt("home.products.title")}</h2>
            <p className="mkt-lead">{mt("home.products.lead")}</p>
          </div>
          <ul>
            <Feature art={<SendArt />} title="home.products.send.title" body="home.products.send.body">
              <p><TextLink href="/send-money">{mt("home.products.send.link")}</TextLink></p>
            </Feature>
            <Feature art={<BalancesArt />} title="home.products.balances.title" body="home.products.balances.body">
              <Placeholder text={mt("home.products.balances.placeholder")} />
            </Feature>
            <Feature art={<RecipientsArt />} title="home.products.recipients.title" body="home.products.recipients.body" />
          </ul>
        </div>
      </section>

      <section className="mkt-section mkt-inverse" aria-labelledby="safety-title">
        <div className="mkt-container">
          <h2 id="safety-title" className="mkt-title">{mt("home.security.title")}</h2>
          <p className="mkt-lead mkt-section__lead">{mt("home.security.lead")}</p>
          <ul className="mkt-points">
            {SAFETY.map((point) => (
              <li key={point.title} className="mkt-point">
                <h3>{mt(point.title)}</h3>
                <p>{mt(point.body)}</p>
              </li>
            ))}
          </ul>
          <div className="mkt-inverse__foot">
            <p><TextLink href="/security">{mt("home.security.link")}</TextLink></p>
            <Placeholder text={mt("security.protection.placeholder")} />
          </div>
        </div>
      </section>

      <section className="mkt-section" aria-labelledby="cta-title">
        <div className="mkt-container">
          <div className="mkt-cta">
            <div className="mkt-cta__body">
              <h2 id="cta-title" className="mkt-title">{mt("home.cta.title")}</h2>
              <p className="mkt-lead">{mt("home.cta.body")}</p>
            </div>
            <CtaLink href={AUTH_ROUTES.signUp}>{mt("nav.signUp")}</CtaLink>
          </div>
        </div>
      </section>
    </>
  );
}
