"use client";

import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { Notice } from "@/components/form";
import { PageHeader } from "@/components/page";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/primitives/dialog";
import { SheetContent } from "@/components/primitives/sheet";
import { useToast } from "@/components/primitives/toast";
import { Button, ErrorState, Icon, Skeleton, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate, formatMoney, formatTime } from "@/lib/format";
import { useMediaQuery } from "@/lib/use-media-query";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";

export default function TransactionPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery(() => api.getActivity(id), [id]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const activity = query.data;
  const narrow = useMediaQuery("(max-width: 599.98px)");
  const { toast } = useToast();

  async function cancel() {
    setBusy(true);
    setFailure(null);
    try {
      await api.cancelTransfer(id);
      setConfirming(false);
      toast({ title: t("tx.cancelled") });
      query.reload();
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

  const incoming = activity?.direction === "IN";
  return (
    <div className="stack stack--lg">
      <PageHeader back="/transactions" title={t("tx.details")} />
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !activity ? <Skeleton height={360} /> : (
        <div className="stack stack--lg enter">
          <article className="card receipt" aria-labelledby="tx-title">
            {/* Who, how much, and where it is: the amount is the display figure. */}
            <div className="detail-hero receipt__hero">
              <div className="detail-hero__top">
                <span className="direction-mark" data-direction={activity.direction} aria-hidden="true"><Icon name={incoming ? "in" : "out"} size={24} /></span>
                <div className="detail-hero__name">
                  <h2 id="tx-title" className="detail-hero__title">{activity.title}</h2>
                  <p className="detail-hero__meta">
                    <span>{t(`tx.type.${activity.type}` as MessageKey)}</span>
                    <span>{formatDate(activity.createdAt)}</span>
                  </p>
                </div>
              </div>
              <div className="figure-head">
                <p className={incoming ? "display text-positive" : "display"}>{formatMoney(activity.primaryAmount, { sign: activity.direction })}</p>
                <StatusBadge status={activity.status} />
              </div>
            </div>
            <dl className="rows">
              <div className="row"><dt>{activity.type === "TRANSFER" ? t("tx.youSent") : t("tx.amount")}</dt><dd className="row__value">{formatMoney(activity.primaryAmount)}</dd></div>
              {activity.secondaryAmount && <div className="row"><dt>{t("tx.theyGet")}</dt><dd className="row__value">{formatMoney(activity.secondaryAmount)}</dd></div>}
              {activity.reference && <div className="row"><dt>{t("tx.reference")}</dt><dd className="row__value">{activity.reference}</dd></div>}
              <div className="row"><dt>{t("tx.date")}</dt><dd className="row__value">{formatDate(activity.createdAt)} {formatTime(activity.createdAt)}</dd></div>
            </dl>
            {activity.status === "AWAITING_PAYMENT" && (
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
          {activity.status === "IN_PROGRESS" && (
            <Notice tone="neutral" title={t("tx.processing")}><p>{t("tx.processingBody")}</p></Notice>
          )}
        </div>
      )}
    </div>
  );
}
