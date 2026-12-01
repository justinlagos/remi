"use client";

import { api } from "@/lib/api";
import { formatRate, formatTime } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/**
 * Today's rates, as one card: the backend's first corridor large (it decides which matters most),
 * the others in one quiet line under it, and the time they were set. Nothing scrolls sideways and
 * no pair is ever cut, so a rate is never read wrong.
 */
export function RateStrip() {
  const query = useQuery(() => api.getCorridorRates(), []);
  if (query.error) {
    return (
      <div className="remi-rates remi-rates--failed">
        <p>{t("remi.rates.failed")}</p>
        <button type="button" className="remi-link" onClick={query.reload}>{t("remi.rates.retry")}</button>
      </div>
    );
  }
  if (!query.data) {
    return <div className="remi-rates" role="status" aria-label={t("remi.rates.loading")}><span className="skeleton remi-rates__skeleton" /></div>;
  }
  if (!query.data.length) return <p className="remi-rates remi-rates--none">{t("remi.rates.none")}</p>;
  const [main, ...others] = query.data;
  const asOf = query.data.reduce((latest, rate) => (rate.asOf > latest ? rate.asOf : latest), main!.asOf);
  return (
    <section className="remi-rate" aria-labelledby="remi-rate-title">
      <div className="remi-rate__head">
        <h2 className="remi-rate__label" id="remi-rate-title">{t("remi.rates.today", { source: main!.sourceCurrency, target: main!.targetCurrency })}</h2>
        <p className="remi-rate__time"><time dateTime={asOf}>{t("remi.rates.indicative", { time: formatTime(asOf) })}</time></p>
      </div>
      <p className="remi-rate__value">{t("remi.rates.pair", { source: main!.sourceCurrency, rate: formatRate(main!.rate), target: main!.targetCurrency })}</p>
      {others.length > 0 && (
        <ul className="remi-rate__others" aria-label={t("remi.rates.others")}>
          {others.map((rate) => (
            <li key={`${rate.sourceCurrency}-${rate.targetCurrency}`}>
              {t("remi.rates.short", { source: rate.sourceCurrency, target: rate.targetCurrency, rate: formatRate(rate.rate) })}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
