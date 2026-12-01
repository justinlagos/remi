"use client";

import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { AccountIcon, accountLine, copyText, payoutLabel } from "@/components/account";
import { Logo } from "@/components/logo";
import { PageHeader } from "@/components/page";
import { SimulatedBadge } from "@/components/pay";
import { useToast } from "@/components/primitives/toast";
import { Button, ButtonLink, ErrorState, Skeleton, StatusBadge } from "@/components/ui";
import { api, type Receipt } from "@/lib/api";
import { formatDate, formatMoney, formatRate, formatTime } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/**
 * A transfer's receipt (`GET /transfers/:id/receipt`), laid out to print: the print stylesheet
 * (account.css) drops the shell, the header and every button, leaving the receipt itself. Share
 * uses the Web Share API where there is one and copies the link otherwise. The PDF is offered when
 * the backend has one. While the rails are simulated, the receipt says so.
 */
export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery(() => api.getReceipt(id), [id]);
  const environment = useQuery(() => api.getEnvironment(), []);
  return (
    <div className="stack stack--lg acct-receipt-page">
      <PageHeader back={`/transactions/${id}`} title={t("account.receipt.title")} />
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <Skeleton height={480} /> : (
        <>
          <ReceiptCard receipt={query.data} simulated={environment.data?.simulated ?? false} />
          <ReceiptActions receipt={query.data} />
        </>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="row"><dt>{label}</dt><dd className="row__value">{children}</dd></div>;
}

function ReceiptCard({ receipt, simulated }: { receipt: Receipt; simulated: boolean }) {
  const { recipient } = receipt;
  return (
    <article className="card acct-receipt enter" aria-labelledby="receipt-title">
      <header className="acct-receipt__head">
        <Logo height={28} />
        <SimulatedBadge />
      </header>
      <div className="acct-receipt__hero">
        <h2 id="receipt-title" className="acct-receipt__title">{t("account.receipt.lead", { number: receipt.number })}</h2>
        <p className="acct-receipt__gets">{t("account.receipt.gets", { name: recipient.name })}</p>
        <p className="acct-figure">{formatMoney(receipt.targetAmount)}</p>
        <StatusBadge status={receipt.status} />
      </div>
      <dl className="rows">
        <Row label={t("account.receipt.number")}>{receipt.number}</Row>
        <Row label={t("account.receipt.issued")}>{formatDate(receipt.issuedAt)} {formatTime(receipt.issuedAt)}</Row>
        <Row label={t("account.receipt.from")}>{receipt.senderName}</Row>
        <Row label={t("account.receipt.to")}>{recipient.name}</Row>
        <Row label={t("account.receipt.account")}>{accountLine(recipient)}</Row>
        <Row label={t("account.detail.payout")}>{payoutLabel(recipient)}</Row>
      </dl>
      <dl className="rows acct-receipt__money">
        <Row label={t("account.receipt.youSent")}>{formatMoney(receipt.sourceAmount)}</Row>
        <Row label={t("account.receipt.fees")}>{formatMoney(receipt.fee)}</Row>
        <Row label={t("account.receipt.rate")}>{t("send.amount.rateValue", { source: receipt.sourceAmount.currency, rate: formatRate(receipt.rate), target: receipt.targetAmount.currency })}</Row>
        <Row label={t("account.receipt.gets", { name: recipient.name })}>{formatMoney(receipt.targetAmount)}</Row>
        <Row label={t("account.receipt.charged", { method: receipt.paymentMethodLabel })}>{formatMoney(receipt.charge)}</Row>
      </dl>
      {simulated && <p className="acct-receipt__note">{t("account.receipt.simulated")}</p>}
    </article>
  );
}

function ReceiptActions({ receipt }: { receipt: Receipt }) {
  const { toast } = useToast();

  async function share() {
    const url = new URL(receipt.shareUrl ?? window.location.pathname, window.location.origin).toString();
    const data: ShareData = {
      title: t("account.receipt.shareTitle", { number: receipt.number }),
      text: t("account.receipt.shareText", { number: receipt.number, name: receipt.recipient.name }),
      url,
    };
    if (typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare(data))) {
      try {
        await navigator.share(data);
        return;
      } catch (reason) {
        // Closing the share sheet is a choice, not a failure.
        if (reason instanceof DOMException && reason.name === "AbortError") return;
      }
    }
    const copied = await copyText(url);
    toast(copied ? { title: t("account.receipt.linkCopied") } : { title: t("account.receipt.linkFailed"), tone: "negative" });
  }

  return (
    <div className="acct-actions acct-receipt-actions">
      <Button onClick={() => window.print()}><AccountIcon name="print" />{t("account.receipt.print")}</Button>
      <Button variant="secondary" onClick={() => void share()}><AccountIcon name="share" />{t("account.receipt.share")}</Button>
      {receipt.pdfUrl && (
        <a className="btn btn--secondary" href={receipt.pdfUrl} download><AccountIcon name="download" />{t("account.receipt.pdf")}</a>
      )}
      <ButtonLink href={`/transactions/${receipt.transferId}`} variant="neutral">{t("account.receipt.back")}</ButtonLink>
    </div>
  );
}
