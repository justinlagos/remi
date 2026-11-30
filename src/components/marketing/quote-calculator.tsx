"use client";

import type { ReactNode } from "react";
import { ErrorState, MoneyInput } from "@/components/ui";
import { apiMode, type Quote } from "@/lib/api";
import { formatMoney, formatNumber, formatRate, formatTime } from "@/lib/format";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import { CtaLink } from "./cta-link";
import { useLandingQuote, useQuoteState, type QuoteState } from "./example-quote";

type Layout = "hero" | "block";

type ViewProps = {
  state: QuoteState;
  /** Show every part of the fee (pricing) instead of the short summary. */
  breakdown?: boolean;
  lead?: string;
  /**
   * "hero": the landing page's quote card, fields stacked, the primary action of the page.
   * "block": an inner page section on the 12 column grid, title in the first four columns.
   */
  layout: Layout;
  /** Extra content under the title in the block layout (the pricing page's note on example figures). */
  aside?: ReactNode;
};

/**
 * The typed amount once the field is left, written with two decimals ("250" becomes "250.00"),
 * so it reads like the figure beside it. MoneyInput adds the grouping ("1,250.00"). Formatting
 * only: the number itself is unchanged.
 */
function settledAmount(raw: string): string {
  return raw !== "" && Number.isFinite(Number(raw)) ? Number(raw).toFixed(2) : raw;
}

/** An inner page's calculator, with its own state. */
export function QuoteCalculator({ breakdown, lead, aside }: { breakdown?: boolean; lead?: string; aside?: ReactNode }) {
  const state = useQuoteState();
  return <QuoteView state={state} layout="block" breakdown={breakdown} lead={lead} aside={aside} />;
}

/** The landing page's one calculator, the hero's quote card, on the page's shared quote state. */
export function HeroQuote() {
  const state = useLandingQuote();
  if (!state) throw new Error("HeroQuote needs ExampleQuoteProvider");
  return <QuoteView state={state} layout="hero" />;
}

/**
 * Example quote from the backend contract (api.createQuote). Every figure shown comes from
 * the quote: this component never calculates a fee, a rate or an amount itself.
 *
 * The two amounts are a matched pair: the same field, both grouped with two decimals ("100.00"
 * and "198,500.00"); MoneyInput keeps what is typed as typed while editing. The quote's facts are
 * rows under the pair, figures on the right edge, then how long the quote is held.
 */
function QuoteView({ state, breakdown = false, lead, layout, aside }: ViewProps) {
  const { currencies, amount, setAmount, source, setSource, target, setTarget, pending, current, status, quote } = state;
  const hero = layout === "hero";
  return (
    <section className="mkt-quote" data-layout={layout} aria-labelledby="quote-title">
      <div className="mkt-quote__head">
        <div className="mkt-quote__heading">
          <h2 id="quote-title" className="mkt-quote__title">{mt("calc.title")}</h2>
          {apiMode === "mock" && <span className="demo-flag">{t("common.demo")}</span>}
        </div>
        {lead && <p className="mkt-quote__lead">{lead}</p>}
        {aside}
      </div>
      <div className="mkt-quote__body">
        <div className="mkt-quote__fields" onBlur={(event) => { if (event.target.id === "quote-send") setAmount(settledAmount); }}>
          <MoneyInput id="quote-send" label={t("send.amount.from")} value={amount} currency={source}
            currencies={currencies.data} onValue={setAmount} onCurrency={setSource} />
          <MoneyInput id="quote-get" label={t("send.amount.to")} value={current ? formatNumber(current.targetAmount) : ""}
            currency={target} currencies={currencies.data} onCurrency={setTarget} busy={pending && !current} />
        </div>
        {currencies.error && <ErrorState error={new Error(mt("calc.currenciesError"))} onRetry={currencies.reload} />}
        <div className="mkt-quote__outcome">
          {/* While an older quote is on screen it is dimmed, so the status is only read out, not shown. */}
          <p className={current ? "sr-only" : "mkt-quote__status"} role="status" data-tone={quote.error && !pending ? "negative" : undefined}>{status}</p>
          {current && (
            <div className="mkt-quote__result" data-stale={pending ? "true" : undefined}>
              {breakdown ? <Breakdown quote={current} /> : <Summary quote={current} />}
              <p className="mkt-quote__held">{mt("calc.held", { time: formatTime(current.expiresAt) })}</p>
            </div>
          )}
        </div>
        <div className="mkt-quote__foot">
          <p className="mkt-quote__note">
            <span className="mkt-quote__note-text">{mt("calc.note")}</span>
            {apiMode === "mock" && <> <strong>{mt("demo.note")}</strong></>}
          </p>
          <CtaLink href={AUTH_ROUTES.signUp} size="lg" className="mkt-quote__cta">{hero ? mt("nav.sendMoney") : mt("calc.cta")}</CtaLink>
        </div>
      </div>
    </section>
  );
}

function rateText(quote: Quote) {
  return mt("calc.rateValue", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency });
}

function Summary({ quote }: { quote: Quote }) {
  return (
    <dl className="mkt-facts">
      <div>
        <dt>{mt("calc.fee")}</dt>
        <dd>{formatMoney({ amount: quote.fee.total, currency: quote.sourceCurrency })}</dd>
      </div>
      <div>
        <dt>{mt("calc.rate")}</dt>
        <dd>{rateText(quote)}</dd>
      </div>
      <div>
        <dt>{mt("calc.arrival")}</dt>
        <dd>{quote.deliveryEstimate}</dd>
      </div>
    </dl>
  );
}

function Breakdown({ quote }: { quote: Quote }) {
  const money = (amount: number, currency = quote.sourceCurrency) => formatMoney({ amount, currency });
  return (
    <div className="mkt-breakdown">
      <h3 className="mkt-breakdown__title">{mt("calc.breakdown")}</h3>
      <dl className="mkt-facts">
        {quote.fee.items.map((item) => (
          <div key={item.label} data-variant="part">
            <dt>{item.label}</dt>
            <dd>{money(item.amount)}</dd>
          </div>
        ))}
        <div data-variant="total">
          <dt>{mt("calc.feeTotal")}</dt>
          <dd>{money(quote.fee.total)}</dd>
        </div>
        <div>
          <dt>{mt("calc.rate")}</dt>
          <dd>{rateText(quote)}</dd>
        </div>
        <div>
          <dt>{mt("calc.youPay")}</dt>
          <dd>{money(quote.sourceAmount)}</dd>
        </div>
        <div>
          <dt>{t("send.amount.to")}</dt>
          <dd>{money(quote.targetAmount, quote.targetCurrency)}</dd>
        </div>
        <div>
          <dt>{mt("calc.arrival")}</dt>
          <dd>{quote.deliveryEstimate}</dd>
        </div>
      </dl>
    </div>
  );
}
