"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { Notice } from "@/components/fields";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/primitives/dialog";
import { SheetContent } from "@/components/primitives/sheet";
import { useToast } from "@/components/primitives/toast";
import { Button, ErrorState, Icon, Skeleton, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { useMediaQuery } from "@/lib/use-media-query";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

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

  return (
    <div className="stack stack--lg">
      <div className="page-head__title">
        <Link href="/transactions" className="icon-btn" aria-label={t("common.back")}><Icon name="back" /></Link>
        <h1 className="title-screen">{t("tx.details")}</h1>
      </div>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !activity ? <Skeleton height={240} /> : (
        <div className="stack stack--lg enter">
          <div className="card stack stack--md">
            <div className="figure-head">
              <p className="title-body text-primary">{activity.title}</p>
              <p className="title-screen text-primary num">{formatMoney(activity.primaryAmount, { sign: activity.direction })}</p>
              <StatusBadge status={activity.status} />
            </div>
            <dl className="rows">
              <div className="row"><dt>{activity.type === "TRANSFER" ? t("tx.youSent") : t("tx.amount")}</dt><dd className="row__value">{formatMoney(activity.primaryAmount)}</dd></div>
              {activity.secondaryAmount && <div className="row"><dt>{t("tx.theyGet")}</dt><dd className="row__value">{formatMoney(activity.secondaryAmount)}</dd></div>}
              {activity.reference && <div className="row"><dt>{t("tx.reference")}</dt><dd className="row__value">{activity.reference}</dd></div>}
              <div className="row"><dt>{t("tx.date")}</dt><dd className="row__value">{formatDate(activity.createdAt)}</dd></div>
            </dl>
          </div>
          {activity.status === "IN_PROGRESS" && (
            <Notice tone="neutral" title={t("tx.processing")}><p>{t("tx.processingBody")}</p></Notice>
          )}
          {activity.status === "AWAITING_PAYMENT" && (
            <div className="card stack">
              <h2 className="title-body">{t("tx.readyToPay")}</h2>
              <p>{t("tx.readyToPayBody")}</p>
              {/* A dialog on wider screens, a bottom sheet on phones. It stays open while the cancel is in flight. */}
              <Dialog open={confirming} onOpenChange={(next) => { if (!busy) setConfirming(next); }}>
                <div><DialogTrigger asChild><Button variant="negative-soft">{t("tx.cancel")}</Button></DialogTrigger></div>
                {narrow
                  ? <SheetContent side="bottom" onOpenAutoFocus={focusKeep}>{confirmBody}</SheetContent>
                  : <DialogContent onOpenAutoFocus={focusKeep}>{confirmBody}</DialogContent>}
              </Dialog>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
