"use client";

import { useState } from "react";
import { ErrorState, MoneyInput } from "@/components/ui";
import { api, apiMode, type Quote } from "@/lib/api";
import { formatMoney, formatNumber, formatRate } from "@/lib/format";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import { CtaLink } from "./cta-link";

/**
 * Example quote from the backend contract (api.createQuote). Every figure shown comes from
 * the quote: this component never calculates a fee, a rate or an amount itself.
 */
export function QuoteCalculator({ breakdown = false, lead }: { breakdown?: boolean; lead?: string }) {
  const currencies = useQuery(() => api.getCurrencies(), []);
  const [amount, setAmount] = useState("100");
  const [source, setSource] = useState("GBP");
  const [target, setTarget] = useState("NGN");
  const debounced = useDebounced(amount);
  const value = Number(debounced);
  const quote = useQuery(
    () => (value > 0 ? api.createQuote({ sourceCurrency: source, targetCurrency: target, sourceAmount: value }) : Promise.resolve(null)),
    [value, source, target],
  );
  const pending = quote.loading || debounced !== amount;
  const current = quote.error ? null : quote.data ?? null;
  const status = pending ? mt("calc.loading") : quote.error ? quote.error.message : !current ? mt("calc.empty") : "";

  return (
    <section className="mkt-quote" aria-labelledby="quote-title">
      <div className="mkt-quote__head">
        <h2 id="quote-title" className="mkt-quote__title">{mt("calc.title")}</h2>
        {apiMode === "mock" && <span className="demo-flag">{t("common.demo")}</span>}
      </div>
      {lead && <p className="mkt-quote__lead">{lead}</p>}
      <div className="mkt-quote__fields">
        <MoneyInput id="quote-send" label={t("send.amount.from")} value={amount} currency={source}
          currencies={currencies.data} onValue={setAmount} onCurrency={setSource} />
        <MoneyInput id="quote-get" label={t("send.amount.to")} value={current ? formatNumber(current.targetAmount) : ""}
          currency={target} currencies={currencies.data} onCurrency={setTarget} busy={pending && !current} />
      </div>
      {currencies.error && <ErrorState error={new Error(mt("calc.currenciesError"))} onRetry={currencies.reload} />}
      <div>
        {/* While an older quote is on screen it is dimmed, so the status is only read out, not shown. */}
        <p className={current ? "sr-only" : "mkt-quote__status"} role="status" data-tone={quote.error && !pending ? "negative" : undefined}>{status}</p>
        {current && (
          <div className="mkt-quote__result" data-stale={pending ? "true" : undefined}>
            {breakdown ? <Breakdown quote={current} /> : <Summary quote={current} />}
          </div>
        )}
      </div>
      <div className="mkt-quote__foot">
        <p className="mkt-quote__note">
          {mt("calc.note")}
          {apiMode === "mock" && <> <strong>{mt("demo.note")}</strong></>}
        </p>
        <CtaLink href={AUTH_ROUTES.signUp}>{mt("calc.cta")}</CtaLink>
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
      <dl className="rows">
        {quote.fee.items.map((item) => (
          <div className="row" key={item.label}>
            <dt>{item.label}</dt>
            <dd className="row__value">{money(item.amount)}</dd>
          </div>
        ))}
        <div className="row mkt-breakdown__total">
          <dt>{mt("calc.feeTotal")}</dt>
          <dd className="row__value">{money(quote.fee.total)}</dd>
        </div>
        <div className="row">
          <dt>{mt("calc.rate")}</dt>
          <dd className="row__value">{rateText(quote)}</dd>
        </div>
        <div className="row">
          <dt>{mt("calc.youPay")}</dt>
          <dd className="row__value">{money(quote.sourceAmount)}</dd>
        </div>
        <div className="row">
          <dt>{t("send.amount.to")}</dt>
          <dd className="row__value">{money(quote.targetAmount, quote.targetCurrency)}</dd>
        </div>
        <div className="row">
          <dt>{mt("calc.arrival")}</dt>
          <dd className="row__value">{quote.deliveryEstimate}</dd>
        </div>
      </dl>
    </div>
  );
}
