"use client";

import { useId } from "react";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { formatMoney, formatRate } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { CardError, CardFrame, CardSkeleton, Figures, formatClock, useSecondsLeft } from "../card-frame";
import { useThread } from "../thread-state";

/** A quote from the platform: rate, fee, what you send and what they get, how long the rate is held. */
export function RateQuoteCard({ quoteId, answer }: { quoteId: string; answer: string | null }) {
  const { send, busy } = useThread();
  const titleId = useId();
  const query = useQuery(() => api.getQuote(quoteId), [quoteId]);
  const quote = query.data;
  const left = useSecondsLeft(quote?.expiresAt);
  if (query.error) return <CardError error={query.error} onRetry={query.reload} />;
  if (!quote) return <CardSkeleton label={t("remi.quote.loading")} lines={4} />;
  const answered = answer !== null;
  return (
    <CardFrame title={t("remi.quote.title", { source: quote.sourceCurrency, target: quote.targetCurrency })} titleId={titleId}>
      <Figures rows={[
        { label: t("remi.quote.youSend"), value: formatMoney({ amount: quote.sourceAmount, currency: quote.sourceCurrency }) },
        { label: t("remi.quote.fee"), value: formatMoney({ amount: quote.fee.total, currency: quote.sourceCurrency }) },
        { label: t("remi.quote.rate"), value: t("remi.rates.pair", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency }) },
        { label: t("remi.quote.arrival"), value: quote.deliveryEstimate },
        { label: t("remi.quote.theyGet"), value: formatMoney({ amount: quote.targetAmount, currency: quote.targetCurrency }), strong: true },
      ]} />
      <p className="remi-card__note" aria-live="off">
        {left > 0 ? t("remi.quote.held", { time: formatClock(left) }) : t("remi.quote.expired")}
      </p>
      <div className="remi-card__actions">
        <Button variant="secondary" size="sm" aria-disabled={answered || busy || undefined}
          onClick={() => { if (!answered && !busy) void send(t("remi.quote.send"), `quote:${quoteId}`); }}>
          {t("remi.quote.send")}
        </Button>
      </div>
    </CardFrame>
  );
}
