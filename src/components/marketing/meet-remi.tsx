"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LogoSymbol } from "@/components/logo";
import { formatMoney, formatRate } from "@/lib/format";
import { mt, type MarketingKey } from "@/messages/marketing.en";
import { CtaLink } from "./cta-link";
import { useExampleQuote } from "./example-quote";
import { EXAMPLE_PAYMENT_METHODS, EXAMPLE_RECIPIENT } from "./phone-screens/example-data";

const noop = () => () => {};

const STEPS: { title: MarketingKey; body: MarketingKey }[] = [
  { title: "home.remi.1.title", body: "home.remi.1.body" },
  { title: "home.remi.2.title", body: "home.remi.2.body" },
  { title: "home.remi.3.title", body: "home.remi.3.body" },
];

/**
 * Meet Remi, straight after the hero: what Remi is in one sentence, the three things that make it
 * safe to use (ask in your own words, check the slip, confirm with your PIN), and a conversation
 * that plays once when it comes into view. The conversation reads the hero calculator's example
 * quote, so its slip carries real figures from the API and changes when the hero amount changes;
 * nothing is worked out here. With reduced motion the conversation is simply there.
 */
export function MeetRemi() {
  const stage = useRef<HTMLDivElement>(null);
  // Ready once the page's script runs (the server draws the conversation in full); played once seen.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [played, setPlayed] = useState(false);
  useEffect(() => {
    const element = stage.current;
    if (!element || played) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setPlayed(true); observer.disconnect(); }
    }, { rootMargin: "0px 0px -20% 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [played]);
  const { quote } = useExampleQuote();
  const figure = (value: string | null, width: string) => value ?? <span className="skeleton mkt-remi__skeleton" style={{ inlineSize: width }} />;
  const source = quote ? formatMoney({ amount: quote.sourceAmount, currency: quote.sourceCurrency }) : null;

  return (
    <section id="meet-remi" className="mkt-scene mkt-remi" data-tone="light" aria-labelledby="remi-title">
      <div className="mkt-container mkt-remi__grid">
        <div className="mkt-remi__text">
          <p className="mkt-remi__eyebrow"><LogoSymbol size={16} decorative />{mt("home.remi.eyebrow")}</p>
          <h2 id="remi-title" className="mkt-section-title">{mt("home.remi.title")}</h2>
          <p className="mkt-lead">{mt("home.remi.lead")}</p>
          <ol className="mkt-remi__steps">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="mkt-remi__num" aria-hidden="true">{index + 1}</span>
                <span><strong>{mt(step.title)}</strong> {mt(step.body)}</span>
              </li>
            ))}
          </ol>
          <p><CtaLink href="/register" arrow>{mt("home.remi.cta")}</CtaLink></p>
        </div>

        <figure className="mkt-remi__stage" aria-labelledby="remi-demo-caption">
          {/* The conversation is an illustration; its words are read once, in order, from the list. */}
          <div ref={stage} className="mkt-remi__chat" data-ready={ready || undefined} data-play={played || undefined}>
            <div className="mkt-remi__head" aria-hidden="true">
              <span className="mkt-remi__mark"><LogoSymbol size={20} decorative /></span>
              <span><strong>Remi</strong><span className="mkt-remi__status">{mt("home.remi.demo.status")}</span></span>
            </div>
            <ol className="mkt-remi__thread">
              <li className="mkt-remi__msg mkt-remi__msg--you">
                <span className="sr-only">{mt("home.remi.demo.youLabel")} </span>{source ? mt("home.remi.demo.you", { amount: source }) : mt("home.remi.demo.youPlain")}
              </li>
              <li className="mkt-remi__msg mkt-remi__msg--remi">
                <span className="sr-only">{mt("home.remi.demo.remiLabel")} </span>{mt("home.remi.demo.found")}
              </li>
              <li className="mkt-remi__slip">
                <div className="mkt-remi__slip-head">
                  <strong>{mt("home.remi.demo.slip")}</strong>
                  <span className="mkt-remi__lock">{mt("home.remi.demo.locked")}</span>
                </div>
                <dl>
                  <div><dt>{mt("home.remi.demo.send")}</dt><dd>{figure(source, "6rem")}</dd></div>
                  <div><dt>{mt("home.remi.demo.fee")}</dt><dd>{figure(quote ? formatMoney({ amount: quote.fee.total, currency: quote.sourceCurrency }) : null, "4rem")}</dd></div>
                  <div><dt>{mt("home.remi.demo.rate")}</dt><dd>{figure(quote ? mt("calc.rateValue", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency }) : null, "8rem")}</dd></div>
                  <div className="mkt-remi__gets"><dt>{mt("home.remi.demo.gets", { name: EXAMPLE_RECIPIENT.name.split(" ")[0]! })}</dt><dd>{figure(quote ? formatMoney({ amount: quote.targetAmount, currency: quote.targetCurrency }) : null, "8rem")}</dd></div>
                  <div><dt>{mt("home.remi.demo.payWith")}</dt><dd>{EXAMPLE_PAYMENT_METHODS[0].label}</dd></div>
                </dl>
                <span className="mkt-remi__confirm" aria-hidden="true">{mt("home.remi.demo.confirm")}</span>
              </li>
              <li className="mkt-remi__pin">
                <span>{mt("home.remi.demo.pin")}</span>
                <span className="mkt-remi__dots" aria-hidden="true"><i /><i /><i /><i /></span>
              </li>
            </ol>
          </div>
          <figcaption id="remi-demo-caption" className="mkt-remi__caption">{mt("home.remi.note")}</figcaption>
        </figure>
      </div>
    </section>
  );
}
