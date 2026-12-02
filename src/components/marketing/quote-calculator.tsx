"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent, useSyncExternalStore, type ReactNode } from "react";
import { ErrorState, MoneyInput } from "@/components/ui";
import { apiMode, type Quote } from "@/lib/api";
import { formatMoney, formatNumber, formatRate, formatTime } from "@/lib/format";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import { SimulatedBadge } from "@/components/pay/simulated-badge";
import { ChangingValue } from "@/components/primitives/changing-value";
import { CtaLink } from "./cta-link";
import { useLandingQuote, useQuoteState, type QuoteState } from "./example-quote";
import { BrandIcon } from "./important-info";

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

/**
 * The currency in the page address (?to=NGN, from the menu's currency links) becomes the one sent
 * to, once the list of currencies confirms it. In its own Suspense boundary, because reading the
 * address keeps this part out of the static render; the calculator itself still renders on the
 * server. It follows the address as it changes, so a second currency link on the same page works.
 */
function TargetFromAddress({ codes, onTarget }: { codes: string[] | undefined; onTarget: (code: string) => void }) {
  const to = useSearchParams().get("to")?.toUpperCase() ?? null;
  const choose = useEffectEvent(onTarget);
  const known = Boolean(to && codes?.includes(to));
  useEffect(() => { if (known && to) choose(to); }, [known, to]);
  return null;
}

/** An inner page's calculator, with its own state. */
export function QuoteCalculator({ breakdown, lead, aside }: { breakdown?: boolean; lead?: string; aside?: ReactNode }) {
  const state = useQuoteState();
  return (
    <>
      <Suspense fallback={null}><TargetFromAddress codes={state.currencies.data} onTarget={state.chooseTarget} /></Suspense>
      <QuoteView state={state} layout="block" breakdown={breakdown} lead={lead} aside={aside} />
    </>
  );
}

/** The clock, in whole seconds, for the hold countdown. Not read on the server: quotes load in the browser. */
function useSeconds(): number {
  return useSyncExternalStore(
    (onChange) => { const timer = window.setInterval(onChange, 1000); return () => window.clearInterval(timer); },
    () => Math.floor(Date.now() / 1000),
    () => 0,
  );
}

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * How long the quote is held: the time it is held until, and quietly beside it the time left,
 * which assistive technology does not hear tick. Once it runs out the figures are struck through
 * (still legible) and a new quote is one press away (an expired quote is never shown as current, ARCHITECTURE decision 15).
 */
function Held({ quote, onRefresh }: { quote: Quote; onRefresh: () => void }) {
  const now = useSeconds();
  const left = Math.max(0, Math.floor(Date.parse(quote.expiresAt) / 1000) - now);
  if (now > 0 && left === 0) {
    return (
      <p className="mkt-quote__held" data-expired="true">
        <span role="status">{mt("calc.expired")}</span>
        <button type="button" className="mkt-quote__refresh" onClick={onRefresh}>{mt("calc.refresh")}</button>
      </p>
    );
  }
  return (
    <p className="mkt-quote__held">
      <span>{mt("calc.held", { time: formatTime(quote.expiresAt) })}</span>
      {now > 0 && <span className="mkt-quote__left" aria-hidden="true">{mt("calc.left", { time: clock(left) })}</span>}
    </p>
  );
}

/** Whether the quote on screen has run out. */
function useExpired(quote: Quote | null): boolean {
  const now = useSeconds();
  return Boolean(quote && now > 0 && Math.floor(Date.parse(quote.expiresAt) / 1000) <= now);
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
  const { currencies, sources, targets, amount, setAmount, source, setSource, target, setTarget, pending, current, status, quote, swap, canSwap } = state;
  const hero = layout === "hero";
  const expired = useExpired(current);
  const firstLoad = !current && pending && Number(amount) > 0;
  return (
    <section className="mkt-quote" data-layout={layout} aria-labelledby="quote-title">
      <div className="mkt-quote__head">
        <div className="mkt-quote__heading">
          <h2 id="quote-title" className="mkt-quote__title">{mt("calc.title")}</h2>
          <SimulatedBadge />
        </div>
        {lead && <p className="mkt-quote__lead">{lead}</p>}
        {aside}
      </div>
      <div className="mkt-quote__body">
        <div className="mkt-quote__fields" onBlur={(event) => { if (event.target.id === "quote-send") setAmount(settledAmount); }}>
          <MoneyInput id="quote-send" label={t("send.amount.from")} value={amount} currency={source}
            currencies={sources} onValue={setAmount} onCurrency={setSource} />
          {/* Only where the backend also sends the other way round; corridors are one-way. */}
          {canSwap && (
            <button type="button" className="mkt-quote__swap" onClick={swap} aria-label={mt("calc.swap")}>
              <BrandIcon name="swap" />
            </button>
          )}
          <MoneyInput id="quote-get" label={t("send.amount.to")} value={current ? formatNumber(current.targetAmount) : ""}
            currency={target} currencies={targets} onCurrency={setTarget} busy={pending && !current} />
        </div>
        {currencies.error && <ErrorState error={new Error(mt("calc.currenciesError"))} onRetry={currencies.reload} />}
        <div className="mkt-quote__outcome">
          {/* While an older quote is on screen it is dimmed, and while the first one loads its rows
              hold their place, so the status is only read out, not shown. */}
          <p className={current || firstLoad ? "sr-only" : "mkt-quote__status"} role="status" data-tone={quote.error && !pending ? "negative" : undefined}>{status}</p>
          {firstLoad && <ResultSkeleton breakdown={breakdown} />}
          {current && (
            <>
              <div className="mkt-quote__result" data-stale={pending ? "true" : undefined} data-expired={expired && !pending ? "true" : undefined}>
                {breakdown ? <Breakdown quote={current} /> : <Summary quote={current} />}
              </div>
              <Held quote={current} onRefresh={quote.reload} />
            </>
          )}
        </div>
        <div className="mkt-quote__foot">
          <p className="mkt-quote__note">
            <span className="mkt-quote__note-text">{mt("calc.note")}</span>
            {apiMode === "mock" && <> <strong>{mt("demo.note")}</strong></>}
          </p>
          <CtaLink href={AUTH_ROUTES.signUp} size="lg" arrow className="mkt-quote__cta">{hero ? mt("nav.sendMoney") : mt("calc.cta")}</CtaLink>
        </div>
      </div>
    </section>
  );
}

/**
 * The result's rows while the first quote loads: the same rows with their labels and a shimmer
 * where each figure will be, so the card keeps its size and nothing below it moves when the
 * quote arrives. Decorative; the status line says it is loading.
 */
function ResultSkeleton({ breakdown }: { breakdown: boolean }) {
  const bar = <span className="skeleton mkt-quote__skeleton" />;
  const labels = breakdown
    ? [null, null, mt("calc.feeTotal"), mt("calc.rate"), mt("calc.youPay"), t("send.amount.to"), mt("calc.arrival")]
    : [mt("calc.fee"), mt("calc.rate"), mt("calc.arrival")];
  return (
    <div className="mkt-quote__result" aria-hidden="true">
      <div className={breakdown ? "mkt-breakdown" : undefined}>
        {breakdown && <p className="mkt-breakdown__title">{mt("calc.breakdown")}</p>}
        <dl className="mkt-facts">
          {labels.map((label, index) => (
            <div key={index} data-variant={label ? undefined : "part"}>
              <dt>{label ?? bar}</dt>
              <dd>{bar}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mkt-quote__held">{bar}</p>
    </div>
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
        <dd><ChangingValue value={formatMoney({ amount: quote.fee.total, currency: quote.sourceCurrency })} /></dd>
      </div>
      <div>
        <dt>{mt("calc.rate")}</dt>
        <dd><ChangingValue value={rateText(quote)} /></dd>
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
