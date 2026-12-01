"use client";

import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { PageHeader } from "@/components/page";
import { TransferTimeline } from "@/components/pay";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/primitives/dialog";
import { SheetContent } from "@/components/primitives/sheet";
import { useToast } from "@/components/primitives/toast";
import { Button, ErrorState, Icon, Skeleton, StatusBadge } from "@/components/ui";
import { api, type TransferDetail } from "@/lib/api";
import { formatDate, formatMoney, formatRate, formatTime } from "@/lib/format";
import { useMediaQuery } from "@/lib/use-media-query";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

export default function TransactionPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery(() => api.getTransfer(id), [id]);
  // The status timeline follows the transfer live; the summary above shows the same state.
  const [live, setLive] = useState<TransferDetail | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const transfer = live?.id === id ? live : query.data;
  const narrow = useMediaQuery("(max-width: 599.98px)");
  const { toast } = useToast();

  async function cancel() {
    setBusy(true);
    setFailure(null);
    try {
      await api.cancelTransfer(id);
      setConfirming(false);
      toast({ title: t("tx.cancelled") });
      setLive(await api.getTransfer(id));
    } catch (reason) {
      setFailure(reason instanceof Error ? reason : new Error(t("error.generic")));
    } finally {
      setBusy(false);
    }
  }

  // Focus starts on the choice that changes nothing.
  const keep = useRef<HTMLButtonElement>(null);
  const focusKeep = (event: Event) => { event.preventDefault(); keep.current?.focus(); };
  const confirmBody = (
    <>
      <DialogHeader>
        <DialogTitle>{t("tx.cancelTitle")}</DialogTitle>
        <DialogDescription>{t("tx.cancelBody")}</DialogDescription>
      </DialogHeader>
      {failure && <ErrorState title={t("tx.cancelFailed")} error={failure} />}
      <DialogFooter>
        <Button variant="negative" block loading={busy} onClick={cancel}>{t("tx.cancel")}</Button>
        <DialogClose asChild><Button ref={keep} variant="neutral" block disabled={busy}>{t("tx.cancelKeep")}</Button></DialogClose>
      </DialogFooter>
    </>
  );

  const source = (amount: number) => (transfer ? formatMoney({ amount, currency: transfer.sourceAmount.currency }) : "");
  return (
    <div className="stack stack--lg">
      <PageHeader back="/transactions" title={t("tx.details")} />
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !transfer ? <Skeleton height={360} /> : (
        <div className="stack stack--lg enter">
          <article className="card receipt" aria-labelledby="tx-title">
            {/* Who, how much, and where it is: the amount is the display figure. */}
            <div className="detail-hero receipt__hero">
              <div className="detail-hero__top">
                <span className="direction-mark" data-direction="OUT" aria-hidden="true"><Icon name="out" size={24} /></span>
                <div className="detail-hero__name">
                  <h2 id="tx-title" className="detail-hero__title">{transfer.recipient.name}</h2>
                  <p className="detail-hero__meta">
                    <span>{t("tx.type.TRANSFER")}</span>
                    <span>{formatDate(transfer.createdAt)}</span>
                  </p>
                </div>
              </div>
              <div className="figure-head">
                <p className="display">{formatMoney(transfer.sourceAmount)}</p>
                <StatusBadge status={transfer.status} />
              </div>
            </div>
            <dl className="rows">
              <div className="row"><dt>{t("tx.youSent")}</dt><dd className="row__value">{formatMoney(transfer.sourceAmount)}</dd></div>
              <div className="row"><dt>{t("pay.slip.fees")}</dt><dd className="row__value">{source(transfer.fee.total)}</dd></div>
              <div className="row"><dt>{t("pay.slip.rate")}</dt><dd className="row__value">{t("send.amount.rateValue", { source: transfer.sourceAmount.currency, rate: formatRate(transfer.rate), target: transfer.targetAmount.currency })}</dd></div>
              <div className="row"><dt>{t("tx.theyGet")}</dt><dd className="row__value">{formatMoney(transfer.targetAmount)}</dd></div>
              <div className="row"><dt>{t("tx.to")}</dt><dd className="row__value">{t("pay.slip.destination", { bank: transfer.recipient.bankName, ending: transfer.recipient.accountEnding })}</dd></div>
              <div className="row"><dt>{t("pay.slip.payWith")}</dt><dd className="row__value">{transfer.paymentMethod.label}</dd></div>
              {transfer.reference && <div className="row"><dt>{t("tx.reference")}</dt><dd className="row__value">{transfer.reference}</dd></div>}
              <div className="row"><dt>{t("tx.date")}</dt><dd className="row__value">{formatDate(transfer.createdAt)} {formatTime(transfer.createdAt)}</dd></div>
            </dl>
            {transfer.canCancel && (
              <section className="receipt__actions" aria-labelledby="tx-pay">
                <h2 id="tx-pay">{t("tx.readyToPay")}</h2>
                <p>{t("tx.readyToPayBody")}</p>
                {/* A dialog on wider screens, a bottom sheet on phones. It stays open while the cancel is in flight. */}
                <Dialog open={confirming} onOpenChange={(next) => { if (!busy) setConfirming(next); }}>
                  <div><DialogTrigger asChild><Button variant="negative-soft">{t("tx.cancel")}</Button></DialogTrigger></div>
                  {narrow
                    ? <SheetContent side="bottom" onOpenAutoFocus={focusKeep}>{confirmBody}</SheetContent>
                    : <DialogContent onOpenAutoFocus={focusKeep}>{confirmBody}</DialogContent>}
                </Dialog>
              </section>
            )}
          </article>
          <TransferTimeline id={id} transfer={transfer} onChange={setLive} />
        </div>
      )}
    </div>
  );
}
