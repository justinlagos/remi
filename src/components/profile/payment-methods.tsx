"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { RowsSkeleton } from "@/components/page";
import { SimulatedBadge } from "@/components/pay/simulated-badge";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/primitives/dialog";
import { SheetContent } from "@/components/primitives/sheet";
import { Button, ErrorState, Icon } from "@/components/ui";
import { api, type DemoCard, type PaymentMethod } from "@/lib/api";
import { useMediaQuery } from "@/lib/use-media-query";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";
import { StatusTag, type Tone } from "./parts";

const OUTCOME_TONE: Record<DemoCard["outcome"], Tone> = { SUCCESS: "done", DECLINE: "failed", TIMEOUT: "attention", DELAYED: "progress" };

const asError = (reason: unknown) => (reason instanceof Error ? reason : new Error(t("error.generic")));

/** A dialog on wide screens and a bottom sheet on phones, with the same contents. */
function Panel({ narrow, onOpenAutoFocus, children }: { narrow: boolean; onOpenAutoFocus?: (event: Event) => void; children: ReactNode }) {
  return narrow
    ? <SheetContent side="bottom" onOpenAutoFocus={onOpenAutoFocus}>{children}</SheetContent>
    : <DialogContent onOpenAutoFocus={onOpenAutoFocus}>{children}</DialogContent>;
}

/** One saved method: its mark, label and default tag, and Make default and Remove. */
export function MethodRow({ method, busy, onMakeDefault, onRemove }: {
  method: PaymentMethod; busy: boolean; onMakeDefault: () => void; onRemove: () => void;
}) {
  const titleId = `method-${method.id}`;
  return (
    <li className="profile-method" aria-labelledby={titleId}>
      <span className="profile-method__mark" aria-hidden="true"><Icon name={method.type === "CARD" ? "card" : "bank"} /></span>
      <div className="profile-method__body">
        <p className="profile-method__title">
          <span id={titleId} tabIndex={-1} data-focus-target>{method.label}</span>
          {method.isDefault && <span className="profile-tag">{t("profile.methods.default")}</span>}
        </p>
        <p className="profile-method__meta">
          {method.type === "CARD"
            ? [method.expires && t("profile.methods.expires", { date: method.expires }), t("profile.methods.cardMeta")].filter(Boolean).join(" · ")
            : t("profile.methods.bankMeta")}
        </p>
      </div>
      {/* Quiet text actions: removing is confirmed in a dialog, which is where the warning colour belongs. */}
      <div className="profile-method__actions">
        {!method.isDefault && (
          <Button variant="neutral" size="sm" loading={busy} onClick={onMakeDefault} className="profile-method__action"
            aria-label={t("profile.methods.makeDefaultLabel", { label: method.label })}>{t("profile.methods.makeDefault")}</Button>
        )}
        <Button variant="neutral" size="sm" onClick={onRemove} className="profile-method__action profile-method__action--remove"
          aria-label={t("profile.methods.removeLabel", { label: method.label })}>{t("profile.methods.remove")}</Button>
      </div>
    </li>
  );
}

/** Asks before removing a method. Focus starts on the choice that changes nothing. */
export function RemoveMethodDialog({ method, onClose, onRemoved }: {
  method: PaymentMethod | null; onClose: () => void; onRemoved: (method: PaymentMethod) => void;
}) {
  const narrow = useMediaQuery("(max-width: 599.98px)");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const keep = useRef<HTMLButtonElement>(null);

  async function remove() {
    if (!method) return;
    setBusy(true);
    setFailure(null);
    try {
      await api.removePaymentMethod(method.id);
      onRemoved(method);
    } catch (reason) {
      setFailure(asError(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={method !== null} onOpenChange={(next) => { if (!next && !busy) { setFailure(null); onClose(); } }}>
      {method && (
        <Panel narrow={narrow} onOpenAutoFocus={(event) => { event.preventDefault(); keep.current?.focus(); }}>
          <DialogHeader>
            <DialogTitle>{t("profile.methods.removeTitle", { label: method.label })}</DialogTitle>
            <DialogDescription>{t("profile.methods.removeBody")}</DialogDescription>
          </DialogHeader>
          {failure && <ErrorState title={t("profile.methods.failed")} error={failure} />}
          <DialogFooter>
            <Button variant="negative" block loading={busy} onClick={remove}>{t("profile.methods.remove")}</Button>
            <DialogClose asChild><Button ref={keep} variant="neutral" block disabled={busy}>{t("profile.methods.removeKeep")}</Button></DialogClose>
          </DialogFooter>
        </Panel>
      )}
    </Dialog>
  );
}

/**
 * Adds a card through the simulated card provider. Card details are never typed into this
 * app: a live provider's own form returns a token, and here the demo cards from
 * `GET /payment-methods/demo-cards` stand in for it, each labelled with what its payments do.
 */
export function AddCardDialog({ onAdded }: { onAdded: (method: PaymentMethod) => void }) {
  const narrow = useMediaQuery("(max-width: 599.98px)");
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const [missing, setMissing] = useState(false);
  const cards = useQuery(() => (open ? api.getDemoCards() : Promise.resolve(null)), [open]);
  const name = useId();
  const errorId = useId();

  function change(next: boolean) {
    if (busy) return;
    setOpen(next);
    if (!next) { setToken(null); setFailure(null); setMissing(false); }
  }

  async function add() {
    if (!token) { setMissing(true); return; }
    setBusy(true);
    setFailure(null);
    try {
      const method = await api.addPaymentMethod({ type: "CARD", providerToken: token });
      setBusy(false);
      change(false);
      onAdded(method);
    } catch (reason) {
      setFailure(asError(reason));
      setBusy(false);
    }
  }

  const list = cards.data;
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild><Button variant="secondary"><Icon name="card" />{t("profile.methods.addCard")}</Button></DialogTrigger>
      <Panel narrow={narrow}>
        <DialogHeader>
          <div className="profile-provider__title">
            <DialogTitle>{t("profile.methods.provider.title")}</DialogTitle>
            <SimulatedBadge />
          </div>
          <DialogDescription>{t("profile.methods.provider.lead")}</DialogDescription>
        </DialogHeader>
        {cards.error ? <ErrorState error={cards.error} onRetry={cards.reload} />
          : !list ? <RowsSkeleton count={4} figure={false} label={t("profile.methods.provider.loading")} />
          : list.length === 0 ? <p className="profile-note">{t("profile.methods.provider.none")}</p>
          : (
            <fieldset className="profile-options" aria-describedby={missing && !token ? errorId : undefined}>
              <legend className="profile-options__legend">{t("profile.methods.provider.legend")}</legend>
              {list.map((card) => (
                <label key={card.token} className="profile-option" data-checked={card.token === token || undefined}>
                  <input type="radio" name={name} value={card.token} checked={card.token === token}
                    onChange={() => { setToken(card.token); setMissing(false); }} />
                  <span className="profile-option__body">
                    <span className="profile-option__title">{card.label}</span>
                    <StatusTag tone={OUTCOME_TONE[card.outcome]}>{t(`profile.methods.provider.outcome.${card.outcome}` as MessageKey)}</StatusTag>
                  </span>
                </label>
              ))}
              {missing && !token && <p className="field__error" id={errorId} role="alert">{t("profile.methods.provider.choose")}</p>}
            </fieldset>
          )}
        {failure && <ErrorState title={t("profile.methods.failed")} error={failure} />}
        <DialogFooter>
          {list && list.length > 0 && <Button block loading={busy} onClick={add}>{t("profile.methods.provider.submit")}</Button>}
          <DialogClose asChild><Button variant="neutral" block disabled={busy}>{t("profile.methods.provider.cancel")}</Button></DialogClose>
        </DialogFooter>
      </Panel>
    </Dialog>
  );
}
