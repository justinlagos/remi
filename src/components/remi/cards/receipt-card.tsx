"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useToast } from "@/components/primitives/toast";
import { Button, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { formatMoney, formatRate } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { CardError, CardFrame, CardSkeleton, Figures } from "../card-frame";

/**
 * The receipt of a transfer, from the platform: number, amounts, method and status. "View
 * receipt" opens the full receipt; Share uses the system share sheet where there is one and
 * copies the link otherwise.
 */
export function ReceiptCard({ transferId }: { transferId: string }) {
  const titleId = useId();
  const query = useQuery(() => api.getReceipt(transferId), [transferId]);
  const { toast } = useToast();
  const [sharing, setSharing] = useState(false);
  const receipt = query.data;
  if (query.error) return <CardError error={query.error} onRetry={query.reload} />;
  if (!receipt) return <CardSkeleton label={t("remi.receipt.loading")} lines={5} size="receipt" />;
  const path = `/transactions/${receipt.transferId}/receipt`;

  async function share() {
    if (!receipt) return;
    const url = receipt.shareUrl ?? new URL(path, window.location.origin).toString();
    const title = t("remi.receipt.shareTitle", { number: receipt.number });
    const text = t("remi.receipt.shareText", { number: receipt.number, name: receipt.recipient.name });
    setSharing(true);
    try {
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title, text, url });
          return;
        } catch (reason) {
          // The user closed the share sheet: nothing to do.
          if (reason instanceof DOMException && reason.name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        toast({ title: t("remi.receipt.copied") });
      } catch {
        toast({ title: t("remi.receipt.copyFailed"), tone: "negative" });
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <CardFrame title={t("remi.receipt.title")} titleId={titleId} className="remi-card--receipt">
      <div className="remi-receipt__head">
        <StatusBadge status={receipt.status} />
        <span className="remi-receipt__number"><span className="sr-only">{t("remi.receipt.number")} </span>{receipt.number}</span>
      </div>
      <Figures rows={[
        { label: t("remi.receipt.to"), value: receipt.recipient.name },
        { label: t("remi.receipt.youSent"), value: formatMoney(receipt.sourceAmount) },
        { label: t("remi.receipt.fee"), value: formatMoney(receipt.fee) },
        { label: t("remi.receipt.charged"), value: formatMoney(receipt.charge) },
        { label: t("remi.receipt.rate"), value: t("remi.rates.pair", { source: receipt.sourceAmount.currency, rate: formatRate(receipt.rate), target: receipt.targetAmount.currency }) },
        { label: t("remi.receipt.method"), value: receipt.paymentMethodLabel },
        { label: t("remi.receipt.theyGot"), value: formatMoney(receipt.targetAmount), strong: true },
      ]} />
      <div className="remi-card__actions">
        {/* Not prefetched: a long conversation can hold many receipts. */}
        <Link href={path} prefetch={false} className="btn btn--secondary btn--sm">{t("remi.receipt.view")}</Link>
        <Button variant="neutral" size="sm" loading={sharing} onClick={() => void share()}>{t("remi.receipt.share")}</Button>
      </div>
    </CardFrame>
  );
}
