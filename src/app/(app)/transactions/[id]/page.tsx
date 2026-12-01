"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ConfirmDialog, CopyButton, accountLine, payoutLabel } from "@/components/account";
import { LogoSymbol } from "@/components/logo";
import { PageHeader } from "@/components/page";
import { TransferTimeline } from "@/components/pay";
import { useToast } from "@/components/primitives/toast";
import { Avatar, Button, ButtonLink, ErrorState, Icon, Skeleton, StatusBadge } from "@/components/ui";
import { api, type TransferDetail } from "@/lib/api";
import { formatDate, formatMoney, formatRate, formatTime } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

const asError = (reason: unknown) => (reason instanceof Error ? reason : new Error(t("error.generic")));

/** Whichever state is newest; a live one wins a tie. */
function newest(...items: Array<TransferDetail | null | undefined>): TransferDetail | null {
  return items.filter((item): item is TransferDetail => Boolean(item))
    .reduce<TransferDetail | null>((best, item) => (!best || Date.parse(item.updatedAt) > Date.parse(best.updatedAt) ? item : best), null);
}

/**
 * One transfer: who, how much and where it is. Every fee item, the rate, what was charged to which
 * payment method, the refund, the reference and the channel; while a bank transfer is awaited, the
 * details to pay to with copy buttons and Cancel; once it has ended, Send again; the receipt; and
 * the live timeline with what went wrong and what to do next. The screen follows the transfer
 * through `api.subscribeTransfer` and announces a change of status.
 */
export default function TransactionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const query = useQuery(() => api.getTransfer(id), [id]);
  const [live, setLive] = useState<TransferDetail | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const [repeating, setRepeating] = useState(false);
  const [repeatError, setRepeatError] = useState<Error | null>(null);

  useEffect(() => {
    let previous: string | null = null;
    const stop = api.subscribeTransfer(id, (next) => {
      setLive(next);
      if (previous && previous !== next.status) setAnnouncement(t("pay.timeline.now", { status: t(`status.${next.status}`) }));
      previous = next.status;
    });
    return stop;
  }, [id]);

  const transfer = newest(live?.id === id ? live : null, query.data);

  async function cancel() {
    setBusy(true);
    setFailure(null);
    try {
      await api.cancelTransfer(id);
      setConfirming(false);
      toast({ title: t("tx.cancelled") });
      setLive(await api.getTransfer(id));
    } catch (reason) {
      setFailure(asError(reason));
    } finally {
      setBusy(false);
    }
  }

  /** A new slip with the same recipient, amount and payment method, reviewed in the send flow. */
  async function repeat() {
    setRepeating(true);
    setRepeatError(null);
    try {
      const intent = await api.repeatTransfer(id);
      // Stays busy while the send flow loads.
      router.push(`/send?intent=${encodeURIComponent(intent.id)}`);
    } catch (reason) {
      setRepeatError(asError(reason));
      setRepeating(false);
    }
  }

  return (
    <div className="stack stack--lg">
      <PageHeader back="/transactions" title={t("tx.details")} />
      <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
      {query.error && !transfer ? <ErrorState error={query.error} onRetry={query.reload} /> : !transfer ? <Skeleton height={360} /> : (
        <div className="stack stack--lg enter">
          <article className="card receipt" aria-labelledby="tx-title">
            <div className="detail-hero receipt__hero">
              <div className="detail-hero__top">
                <Avatar name={transfer.recipient.name} size="lg" accent />
                <div className="detail-hero__name">
                  <h2 id="tx-title" className="detail-hero__title">{transfer.recipient.name}</h2>
                  <p className="detail-hero__meta">
                    <span>{t("tx.type.TRANSFER")}</span>
                    <span>{formatDate(transfer.createdAt)}</span>
                    {transfer.channel === "REMI" && <span className="acct-row__channel"><LogoSymbol size={12} decorative />{t("account.row.channel.REMI")}</span>}
                  </p>
                </div>
              </div>
              <div className="figure-head">
                <p className="acct-figure">{formatMoney(transfer.sourceAmount)}</p>
                <StatusBadge status={transfer.status} />
              </div>
            </div>
            {/* While the money is awaited, what to pay comes first. */}
            {(transfer.bankTransfer || transfer.canCancel) && (
              <section className="receipt__actions acct-pay" aria-labelledby="tx-pay">
                <h2 id="tx-pay">{t("account.detail.notPaid")}</h2>
                <p>{t("account.detail.notPaidBody")}</p>
                {transfer.bankTransfer && <BankDetails bank={transfer.bankTransfer} />}
                {transfer.canCancel && (
                  <ConfirmDialog open={confirming} onOpenChange={setConfirming}
                    trigger={<Button variant="negative-soft" className="acct-action">{t("tx.cancel")}</Button>}
                    title={t("tx.cancelTitle")} body={t("tx.cancelBody")} confirmLabel={t("tx.cancel")} keepLabel={t("tx.cancelKeep")}
                    busy={busy} error={failure} errorTitle={t("tx.cancelFailed")} onConfirm={() => void cancel()} />
                )}
              </section>
            )}
            <div className="receipt__actions acct-detail-actions">
              <div className="acct-actions">
                {transfer.canRepeat && <Button loading={repeating} onClick={() => void repeat()}><Icon name="out" />{t("account.detail.repeat")}</Button>}
                <ButtonLink href={`/transactions/${transfer.id}/receipt`} variant="secondary"><Icon name="receipt" />{t("account.detail.receipt")}</ButtonLink>
              </div>
              {repeatError && <ErrorState title={t("account.detail.repeatFailed")} error={repeatError} />}
            </div>
          </article>
          {/* What happened comes before the breakdown: the status, and any refund or next step with it.
              The bank details to pay to are shown with copy buttons above, so the timeline leaves them out. */}
          <TransferTimeline transfer={{ ...transfer, bankTransfer: null }} />
          <section className="card acct-breakdown" aria-labelledby="tx-breakdown">
            <h2 id="tx-breakdown" className="acct-section-title">{t("account.detail.breakdown")}</h2>
            <Summary transfer={transfer} />
          </section>
        </div>
      )}
    </div>
  );
}

function Row({ label, children, variant, note }: { label: string; children: ReactNode; variant?: "sub" | "total"; note?: string }) {
  return (
    <div className={variant ? `row row--${variant}` : "row"}>
      <dt>{label}</dt>
      <dd className="row__value">{children}{note && <span className="acct-row-note">{note}</span>}</dd>
    </div>
  );
}

function Summary({ transfer }: { transfer: TransferDetail }) {
  const source = (amount: number) => formatMoney({ amount, currency: transfer.sourceAmount.currency });
  const { recipient, refund } = transfer;
  return (
    <dl className="rows">
      <Row label={t("account.detail.youSent")}>{formatMoney(transfer.sourceAmount)}</Row>
      {transfer.fee.items.map((item) => <Row key={item.label} variant="sub" label={item.label}>{source(item.amount)}</Row>)}
      <Row label={t("account.detail.totalFees")}>{source(transfer.fee.total)}</Row>
      <Row label={t("account.detail.rate")}>{t("send.amount.rateValue", { source: transfer.sourceAmount.currency, rate: formatRate(transfer.rate), target: transfer.targetAmount.currency })}</Row>
      <Row label={t("account.detail.gets", { name: recipient.name })}>{formatMoney(transfer.targetAmount)}</Row>
      <Row label={t("account.detail.to")}>{accountLine(recipient)}</Row>
      <Row label={t("account.detail.payout")}>{payoutLabel(recipient)}</Row>
      <Row label={t("account.detail.charged", { method: transfer.paymentMethod.label })}>{formatMoney(transfer.charge)}</Row>
      {refund && (
        <Row label={t("account.detail.refund")} note={t(`account.detail.refundState.${refund.status}`)}>
          {t("account.detail.refundValue", { amount: formatMoney(refund.amount), destination: refund.destination })}
        </Row>
      )}
      {transfer.reference && <Row label={t("tx.reference")}>{transfer.reference}</Row>}
      <Row label={t("account.detail.channel")}>{t(`account.detail.channel.${transfer.channel}`)}</Row>
      {transfer.estimatedArrival && <Row label={t("account.detail.arrival")}>{transfer.estimatedArrival}</Row>}
      <Row label={t("account.detail.created")}>{formatDate(transfer.createdAt)} {formatTime(transfer.createdAt)}</Row>
      <Row label={t("account.detail.transferId")}>{transfer.id}</Row>
    </dl>
  );
}

function BankDetails({ bank }: { bank: NonNullable<TransferDetail["bankTransfer"]> }) {
  const rows: Array<{ label: string; shown: string; value: string }> = [
    { label: t("pay.timeline.bank.payee"), shown: bank.payee, value: bank.payee },
    { label: t("pay.timeline.bank.sortCode"), shown: bank.sortCode, value: bank.sortCode },
    { label: t("pay.timeline.bank.accountNumber"), shown: bank.accountNumber, value: bank.accountNumber },
    { label: t("pay.timeline.bank.reference"), shown: bank.reference, value: bank.reference },
    // The figure alone is copied, as a bank's amount field expects it.
    { label: t("pay.timeline.bank.amount"), shown: formatMoney(bank.amount), value: bank.amount.amount.toFixed(2) },
  ];
  return (
    <div className="acct-bank" aria-labelledby="tx-pay-to">
      <h3 id="tx-pay-to" className="acct-bank__title">{t("account.detail.payTo")}</h3>
      <dl className="rows">
        {rows.map((row) => (
          <div className="row acct-copy-row" key={row.label}>
            <dt>{row.label}</dt>
            <dd className="row__end">
              <span className="row__value">{row.shown}</span>
              <CopyButton value={row.value} label={row.label} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
