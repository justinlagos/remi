"use client";

import type { CSSProperties } from "react";
import { apiMode } from "@/lib/api";
import { formatMoney, formatRate } from "@/lib/format";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import { useExampleQuote } from "./example-quote";

/**
 * Glass chips over the hero showing the example quote: what you send, the fee, the rate and what
 * the recipient gets. Values come straight from api.createQuote. While the quote loads the chips
 * are skeletons of the same size (no layout shift); if it fails the chips are left out quietly.
 */
export function HeroChips() {
  const { quote, failed } = useExampleQuote();
  if (failed) return null;

  const items = quote ? [
    { label: t("send.amount.from"), value: formatMoney({ amount: quote.sourceAmount, currency: quote.sourceCurrency }) },
    { label: mt("calc.fee"), value: formatMoney({ amount: quote.fee.total, currency: quote.sourceCurrency }) },
    { label: mt("calc.rate"), value: mt("calc.rateValue", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency }) },
    { label: t("send.amount.to"), value: formatMoney({ amount: quote.targetAmount, currency: quote.targetCurrency }) },
  ] : null;

  return (
    <div className="mkt-chips" role="group" aria-labelledby="hero-chips-label" data-state={items ? "ready" : "loading"}>
      <p id="hero-chips-label" className="mkt-chips__label">
        {mt("home.hero.chips.label")}
        {apiMode === "mock" && <span className="mkt-chips__demo">{t("common.demo")}</span>}
      </p>
      {items ? (
        <dl className="mkt-chips__list">
          {items.map((item, index) => (
            <div key={item.label} className="mkt-chip" style={{ "--i": index } as CSSProperties}>
              <dt className="mkt-chip__label">{item.label}</dt>
              <dd className="mkt-chip__value">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <>
          <p role="status" className="sr-only">{mt("home.hero.chips.loading")}</p>
          <div className="mkt-chips__list" aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="mkt-chip mkt-chip--skeleton" style={{ "--i": index } as CSSProperties}>
                <span className="mkt-chip__bar" />
                <span className="mkt-chip__bar mkt-chip__bar--value" />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
