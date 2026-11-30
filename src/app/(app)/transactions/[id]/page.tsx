"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button, ErrorState, Icon, Modal, Skeleton, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

export default function TransactionPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery(() => api.getActivity(id), [id]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const activity = query.data;

  async function cancel() {
    setBusy(true);
    setFailure(null);
    try {
      await api.cancelTransfer(id);
      setConfirming(false);
      query.reload();
    } catch (reason) {
      setFailure(reason instanceof Error ? reason : new Error("Something went wrong."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack stack--lg">
      <div className="cluster">
        <Link href="/transactions" className="icon-btn" aria-label={t("common.back")}><Icon name="back" /></Link>
        <h1 className="title-screen">{t("tx.details")}</h1>
      </div>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !activity ? <Skeleton height={200} /> : (
        <>
          <div className="card stack">
            <div className="between">
              <div>
                <p className="title-body text-primary bold">{activity.title}</p>
                <StatusBadge status={activity.status} />
              </div>
              <p className="title-section text-primary bold num">{formatMoney(activity.primaryAmount, { sign: activity.direction })}</p>
            </div>
            <dl className="rows" style={{ margin: 0 }}>
              <div className="row"><dt>{activity.type === "TRANSFER" ? t("tx.youSent") : t("tx.amount")}</dt><dd className="row__value num" style={{ margin: 0 }}>{formatMoney(activity.primaryAmount)}</dd></div>
              {activity.secondaryAmount && <div className="row"><dt>{t("tx.theyGet")}</dt><dd className="row__value num" style={{ margin: 0 }}>{formatMoney(activity.secondaryAmount)}</dd></div>}
              {activity.reference && <div className="row"><dt>{t("tx.reference")}</dt><dd className="row__value" style={{ margin: 0 }}>{activity.reference}</dd></div>}
              <div className="row"><dt>{t("tx.date")}</dt><dd className="row__value" style={{ margin: 0 }}>{formatDate(activity.createdAt)}</dd></div>
            </dl>
          </div>
          {activity.status === "AWAITING_PAYMENT" && (
            <div className="panel stack">
              <h2 className="title-body">{t("tx.readyToPay")}</h2>
              <p>{t("tx.readyToPayBody")}</p>
              <div><Button variant="negative-soft" onClick={() => setConfirming(true)}>{t("tx.cancel")}</Button></div>
            </div>
          )}
          <Modal open={confirming} onClose={() => setConfirming(false)} labelledBy="cancel-title">
            <h2 id="cancel-title" className="title-section">{t("tx.cancelTitle")}</h2>
            <p>{t("tx.cancelBody")}</p>
            {failure && <p role="alert" style={{ color: "var(--color-sentiment-negative)" }}>{failure.message}</p>}
            <Button variant="negative" block disabled={busy} onClick={cancel}>{t("tx.cancel")}</Button>
            <Button variant="neutral" block disabled={busy} onClick={() => setConfirming(false)}>{t("tx.cancelKeep")}</Button>
          </Modal>
        </>
      )}
    </div>
  );
}
