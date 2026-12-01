"use client";

import { useState } from "react";
import { ConfirmSheet, PaymentMethodPicker, PaymentSlip } from "@/components/pay";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/primitives/dialog";
import { SegmentedControl } from "@/components/primitives/segmented-control";
import { SheetContent } from "@/components/primitives/sheet";
import { useToast } from "@/components/primitives/toast";
import { Button, ErrorState, MoneyInput } from "@/components/ui";
import { api, type PaymentIntent } from "@/lib/api";
import { useMediaQuery } from "@/lib/use-media-query";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { CardError, CardSkeleton } from "../card-frame";
import { useThread } from "../thread-state";

/**
 * Remi's payment slip: the shared `PaymentSlip` with the intent loaded from the platform. Edit
 * changes the amount or how to pay through `updatePaymentIntent`; Confirm opens the PIN sheet.
 * After confirmation the thread is loaded again, where the backend has added the live timeline.
 * An earlier card for a slip that was updated later in the thread shows a short line instead.
 */
export function PaymentSlipCard({ intentId, latest }: { intentId: string; latest: boolean }) {
  const thread = useThread();
  const query = useQuery(() => api.getPaymentIntent(intentId), [intentId]);
  // Newer than the query once the user edits, refreshes or confirms here.
  const [local, setLocal] = useState<PaymentIntent | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<Error | null>(null);
  const intent = local ?? query.data;

  if (!latest) return <p className="remi-replaced">{t("remi.slip.replaced")}</p>;
  if (!intent) return query.error ? <CardError error={query.error} onRetry={query.reload} /> : <CardSkeleton label={t("remi.slip.loading")} lines={6} />;

  async function refresh() {
    setRefreshing(true);
    setRefreshError(null);
    try {
      setLocal(await api.refreshPaymentIntent(intentId));
    } catch (reason) {
      setRefreshError(reason instanceof Error ? reason : new Error(t("error.generic")));
    } finally {
      setRefreshing(false);
    }
  }

  async function confirmed(transferId: string) {
    // The live timeline the backend posts takes focus once it is in the thread.
    thread.focusTransfer(transferId);
    setLocal(await api.getPaymentIntent(intentId).catch(() => intent!));
    await thread.reload({ announce: true, until: (detail) => detail.messages.some((message) => message.parts.some((part) => part.type === "CARD" && part.card.kind === "STATUS_TIMELINE" && part.card.transferId === transferId)) });
  }

  const open = intent.status === "OPEN";
  return (
    <div className="remi-slip">
      <PaymentSlip intent={intent} headingLevel={3}
        onConfirm={open ? () => setConfirming(true) : undefined}
        onEdit={open ? () => setEditing(true) : undefined}
        onRefresh={() => void refresh()} refreshing={refreshing} />
      {refreshError && <ErrorState error={refreshError} onRetry={() => void refresh()} />}
      {intent.status === "CONFIRMED" && <p className="remi-card__note remi-slip__done">{t("remi.slip.confirmed")}</p>}
      <ConfirmSheet intent={intent} open={confirming} onOpenChange={setConfirming} onIntent={setLocal}
        onConfirmed={(transfer) => void confirmed(transfer.id)} />
      {editing && <EditSlip intent={intent} onClose={() => setEditing(false)} onSaved={(next) => { setLocal(next); setEditing(false); }} />}
    </div>
  );
}

type Side = "source" | "target";

/** A small sheet (a dialog on wider screens) to change the amount or how to pay. The backend reprices. */
function EditSlip({ intent, onClose, onSaved }: { intent: PaymentIntent; onClose: () => void; onSaved: (intent: PaymentIntent) => void }) {
  const narrow = useMediaQuery("(max-width: 599.98px)");
  const { toast } = useToast();
  const { quote, recipient } = intent;
  const sameCurrency = quote.sourceCurrency === quote.targetCurrency;
  const [side, setSide] = useState<Side>("source");
  const [amounts, setAmounts] = useState({ source: String(quote.sourceAmount), target: String(quote.targetAmount) });
  const [methodId, setMethodId] = useState<string | null>(intent.paymentMethod.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [missing, setMissing] = useState(false);
  const name = recipient.nickname ?? recipient.name.split(/\s+/)[0] ?? recipient.name;

  async function save() {
    const value = Number(amounts[side]);
    if (!amounts[side] || !Number.isFinite(value) || value <= 0) { setMissing(true); return; }
    setMissing(false);
    setBusy(true);
    setError(null);
    const original = side === "source" ? quote.sourceAmount : quote.targetAmount;
    try {
      const next = await api.updatePaymentIntent(intent.id, {
        ...(value !== original ? (side === "source" ? { sourceAmount: value } : { targetAmount: value }) : {}),
        ...(methodId && methodId !== intent.paymentMethod.id ? { paymentMethodId: methodId } : {}),
      });
      toast({ title: t("remi.edit.saved") });
      onSaved(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason : new Error(t("error.generic")));
      setBusy(false);
    }
  }

  const body = (
    <form className="remi-edit" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <DialogHeader>
        <DialogTitle>{t("remi.edit.title")}</DialogTitle>
        <DialogDescription>{t("remi.edit.lead")}</DialogDescription>
      </DialogHeader>
      {!sameCurrency && (
        <SegmentedControl label={t("remi.edit.side")} value={side} onValueChange={setSide}
          options={[{ value: "source", label: t("remi.edit.sideSend") }, { value: "target", label: t("remi.edit.sideGet") }]} />
      )}
      <MoneyInput key={side} id="remi-edit-amount" label={side === "source" ? t("remi.edit.amountSend") : t("remi.edit.amountGet", { name })}
        value={amounts[side]} currency={side === "source" ? quote.sourceCurrency : quote.targetCurrency}
        onValue={(value) => setAmounts((current) => ({ ...current, [side]: value }))}
        error={missing ? t("remi.edit.amountRequired") : undefined} />
      <PaymentMethodPicker value={methodId} onChange={(method) => setMethodId(method.id)} legend={t("remi.edit.method")} />
      {error && <ErrorState title={t("remi.edit.failed")} error={error} />}
      <DialogFooter>
        <Button type="submit" block loading={busy}>{t("remi.edit.save")}</Button>
        <Button variant="neutral" block disabled={busy} onClick={onClose}>{t("remi.edit.cancel")}</Button>
      </DialogFooter>
    </form>
  );
  return (
    <Dialog open onOpenChange={(next) => { if (!next && !busy) onClose(); }}>
      {narrow ? <SheetContent side="bottom" className="remi-edit-panel">{body}</SheetContent> : <DialogContent className="remi-edit-panel">{body}</DialogContent>}
    </Dialog>
  );
}
