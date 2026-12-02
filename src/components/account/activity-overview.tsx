"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink, ErrorState, Icon, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { formatMoney, formatRate, formatTime } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/**
 * This month, the card Activity opens with: what was sent, what is left of the monthly limit
 * (both from `GET /kyc`, which adds up the month), a meter of the two, and the two things people
 * come here to do: send money, or repeat the last transfer.
 */
export function MonthSummary() {
  const kyc = useQuery(() => api.getKyc(), []);
  const data = kyc.data;
  // The meter only draws the backend's two figures against each other; it adds nothing up.
  const used = data && data.limits.monthly.amount > 0 && data.usage.thisMonth.currency === data.limits.monthly.currency
    ? Math.min(1, data.usage.thisMonth.amount / data.limits.monthly.amount) : null;
  return (
    <section className="acct-month" aria-labelledby="acct-month">
      <h2 id="acct-month" className="acct-month__title">{t("account.summary.title")}</h2>
      {kyc.error ? <ErrorState title={t("account.summary.failed")} error={kyc.error} onRetry={kyc.reload} /> : !data ? <Skeleton height={168} /> : (
        <>
          <dl className="acct-month__figures">
            <div className="acct-month__sent">
              <dt>{t("account.summary.sent")}</dt>
              <dd>{formatMoney(data.usage.thisMonth)}</dd>
            </div>
            <div className="acct-month__left">
              <dt>{t("account.summary.remaining")}</dt>
              <dd>{formatMoney(data.usage.remainingThisMonth)}</dd>
            </div>
          </dl>
          {used !== null && <div className="acct-month__meter" aria-hidden="true"><span style={{ inlineSize: `${Math.round(used * 1000) / 10}%` }} /></div>}
          <p className="acct-month__foot">
            <span>{t("account.summary.limit", { amount: formatMoney(data.limits.monthly) })}</span>
            <Link href="/profile/limits" prefetch={false} className="acct-month__link">{t("account.summary.limits")}</Link>
          </p>
          <div className="acct-month__actions">
            <ButtonLink href="/send" size="sm"><Icon name="out" />{t("nav.send")}</ButtonLink>
            <RepeatLast />
          </div>
        </>
      )}
    </section>
  );
}

/** Repeat last: a new slip from the latest transfer (`POST /transfers/:id/repeat`), reviewed in the send flow. */
function RepeatLast() {
  const router = useRouter();
  const latest = useQuery(() => api.getActivities({ size: 1 }), []);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const last = latest.data?.items[0];
  if (!last) return null;
  async function repeat(id: string) {
    setBusy(true);
    setFailed(false);
    try {
      const intent = await api.repeatTransfer(id);
      router.push(`/send?intent=${encodeURIComponent(intent.id)}`);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return (
    <>
      <Button variant="secondary" size="sm" loading={busy} onClick={() => void repeat(last.id)}
        aria-label={t("account.summary.repeatLabel", { name: last.title })}>{t("account.summary.repeat")}</Button>
      {failed && <p className="acct-month__error" role="alert">{t("account.summary.repeatFailed")}</p>}
    </>
  );
}

/** Today's indicative rate for each corridor (`GET /corridors/rates`). */
export function CorridorRates() {
  const rates = useQuery(() => api.getCorridorRates(), []);
  const asOf = rates.data?.[0]?.asOf;
  return (
    <section className="acct-rates-panel" aria-labelledby="acct-rates">
      <h2 id="acct-rates" className="acct-section-title">{t("account.rates.title")}</h2>
      {rates.error ? <ErrorState title={t("account.rates.failed")} error={rates.error} onRetry={rates.reload} /> : !rates.data ? (
        // Four tiles and the time line: the usual loaded shape, so the page below does not jump.
        <div className="acct-rates-panel__loading" role="status" aria-label={t("account.rates.title")}>
          <div className="acct-rates">{[0, 1, 2, 3].map((index) => <span key={index} className="skeleton acct-rate__skeleton" />)}</div>
          <span className="skeleton acct-rates__foot-skeleton" />
        </div>
      ) :
        rates.data.length === 0 ? <p>{t("account.rates.empty")}</p> : (
          <>
            <dl className="acct-rates">
              {rates.data.map((rate) => (
                <div className="acct-rate" key={`${rate.sourceCurrency}-${rate.targetCurrency}`}>
                  <dt>{t("account.rates.pair", { source: rate.sourceCurrency, target: rate.targetCurrency })}</dt>
                  <dd>{t("account.rates.value", { source: rate.sourceCurrency, rate: formatRate(rate.rate), target: rate.targetCurrency })}</dd>
                </div>
              ))}
            </dl>
            {asOf && <p className="acct-rates__foot">{t("account.rates.asOf", { time: formatTime(asOf) })}</p>}
          </>
        )}
    </section>
  );
}
