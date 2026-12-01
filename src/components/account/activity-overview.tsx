"use client";

import Link from "next/link";
import { ErrorState, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { formatMoney, formatRate, formatTime } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/**
 * This month's total sent and what is left of the monthly limit, as `GET /kyc` reports them. The
 * backend adds up the month and works out what is left; this only shows its figures.
 */
export function MonthSummary() {
  const kyc = useQuery(() => api.getKyc(), []);
  return (
    <section className="card acct-panel" aria-labelledby="acct-month">
      <h2 id="acct-month" className="acct-panel__title">{t("account.summary.title")}</h2>
      {kyc.error ? <ErrorState title={t("account.summary.failed")} error={kyc.error} onRetry={kyc.reload} /> : !kyc.data ? <Skeleton height={112} /> : (
        <>
          <dl className="acct-figures">
            <div className="acct-figures__item">
              <dt>{t("account.summary.sent")}</dt>
              <dd className="acct-figures__value">{formatMoney(kyc.data.usage.thisMonth)}</dd>
            </div>
            <div className="acct-figures__item">
              <dt>{t("account.summary.remaining")}</dt>
              <dd className="acct-figures__value">{formatMoney(kyc.data.usage.remainingThisMonth)}</dd>
            </div>
          </dl>
          <p className="acct-panel__foot">
            <span>{t("account.summary.limit", { amount: formatMoney(kyc.data.limits.monthly) })}</span>
            {/* Profile's limits screen; not prefetched, as its route may live in another release. */}
            <Link href="/profile/limits" prefetch={false} className="link-action">{t("account.summary.limits")}</Link>
          </p>
        </>
      )}
    </section>
  );
}

/** Today's indicative rate for each corridor (`GET /corridors/rates`). */
export function CorridorRates() {
  const rates = useQuery(() => api.getCorridorRates(), []);
  const asOf = rates.data?.[0]?.asOf;
  return (
    <section className="card acct-panel" aria-labelledby="acct-rates">
      <h2 id="acct-rates" className="acct-panel__title">{t("account.rates.title")}</h2>
      {rates.error ? <ErrorState title={t("account.rates.failed")} error={rates.error} onRetry={rates.reload} /> : !rates.data ? <Skeleton height={112} /> :
        rates.data.length === 0 ? <p>{t("account.rates.empty")}</p> : (
          <>
            <dl className="rows acct-rates">
              {rates.data.map((rate) => (
                <div className="row" key={`${rate.sourceCurrency}-${rate.targetCurrency}`}>
                  <dt>{t("account.rates.pair", { source: rate.sourceCurrency, target: rate.targetCurrency })}</dt>
                  <dd className="row__value">{t("account.rates.value", { source: rate.sourceCurrency, rate: formatRate(rate.rate), target: rate.targetCurrency })}</dd>
                </div>
              ))}
            </dl>
            {asOf && <p className="acct-panel__foot caption">{t("account.rates.asOf", { time: formatTime(asOf) })}</p>}
          </>
        )}
    </section>
  );
}
