"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Notice, TextField } from "@/components/form";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/primitives/dialog";
import { SheetContent } from "@/components/primitives/sheet";
import { useStill } from "@/components/primitives/motion";
import { Button, ButtonLink, Icon, SuccessMark } from "@/components/ui";
import { api, PaymentApiError, type ConfirmErrorInfo, type PaymentIntent, type Quote, type TransferDetail } from "@/lib/api";
import { formatMoney, formatRate, formatTime } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useMediaQuery } from "@/lib/use-media-query";
import { t } from "@/messages/en";
import { PIN_MIN, PinPad, pinAnnouncement, pinKey } from "./pin-pad";
import { SimulatedBadge } from "./simulated-badge";
import { useDetourHref } from "./return-here";
import { useCountdown } from "./use-countdown";

export type ConfirmSheetProps = {
  intent: PaymentIntent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The transfer the backend started. The sheet closes itself. */
  onConfirmed: (transfer: TransferDetail) => void;
  /** A new slip after a new quote or a reload, so the screen behind shows the same figures. */
  onIntent?: (intent: PaymentIntent) => void;
};

/**
 * Confirms a payment intent with the user's PIN, and an authenticator code when the slip needs one
 * (`requiresMfa`) or the backend asks for it (MFA_REQUIRED). A bottom sheet on phones, a dialog on
 * wider screens. Only `api.confirmPaymentIntent` with the PIN and the slip's hash confirms; nothing
 * typed anywhere else counts as a yes. Each refusal code has its own state and next step.
 */
export function ConfirmSheet({ intent, open, onOpenChange, onConfirmed, onIntent }: ConfirmSheetProps) {
  const narrow = useMediaQuery("(max-width: 599.98px)");
  const [busy, setBusy] = useState(false);
  const pad = useRef<HTMLDivElement>(null);
  const confirmed = useRef(false);
  // The sheet opens from a button that is not a Radix trigger, so focus is handed back to it here.
  const returnTo = useRef<HTMLElement | null>(null);
  // Focus starts on the PIN pad, so typing works at once and the pad is announced as a group.
  const focusPad = (event: Event) => {
    event.preventDefault();
    returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    confirmed.current = false;
    pad.current?.focus();
  };
  // After a confirmation the screen moves on and its new heading takes focus; otherwise focus goes back.
  const keepFocus = (event: Event) => {
    event.preventDefault();
    if (!confirmed.current && returnTo.current?.isConnected) returnTo.current.focus();
  };
  const body = <ConfirmBody intent={intent} padRef={pad} onBusy={setBusy} onIntent={onIntent}
    onConfirmed={(transfer) => { confirmed.current = true; onOpenChange(false); onConfirmed(transfer); }} onClose={() => onOpenChange(false)} />;
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      {narrow
        ? <SheetContent side="bottom" className="pay-confirm-panel" onOpenAutoFocus={focusPad} onCloseAutoFocus={keepFocus}>{body}</SheetContent>
        : <DialogContent className="pay-confirm-panel" onOpenAutoFocus={focusPad} onCloseAutoFocus={keepFocus}>{body}</DialogContent>}
    </Dialog>
  );
}

/** How long "Payment confirmed" shows before the sheet closes: long enough to read, never in the way. */
const CONFIRMED_HOLD_MS = 900;

type Problem =
  | { kind: "short" }
  | { kind: "pin"; attemptsRemaining?: number }
  | { kind: "mfaMissing" }
  | { kind: "mfaInvalid" }
  | { kind: "locked"; until?: string }
  | { kind: "noPin" }
  | { kind: "expired" }
  | { kind: "mismatch" }
  | { kind: "limit"; message: string }
  | { kind: "error"; message: string };

type RateChange = { before: Quote; after: Quote };

const money = (amount: number, currency: string) => formatMoney({ amount, currency });

function ConfirmBody({ intent: given, padRef, onBusy, onConfirmed, onIntent, onClose }: {
  intent: PaymentIntent; padRef: React.RefObject<HTMLDivElement | null>; onBusy: (busy: boolean) => void;
  onConfirmed: (transfer: TransferDetail) => void; onIntent?: (intent: PaymentIntent) => void; onClose: () => void;
}) {
  // A refreshed slip replaces the one the sheet was opened with.
  const [own, setOwn] = useState<PaymentIntent | null>(null);
  const intent = own && own.id === given.id ? own : given;
  const [stage, setStage] = useState<"pin" | "mfa">("pin");
  const [pin, setPin] = useState("");
  const [code, setCode] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const pinHref = useDetourHref("/onboarding/pin", intent.id);
  const kycHref = useDetourHref("/onboarding/kyc", intent.id);
  const [rateChange, setRateChange] = useState<RateChange | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [working, setWorking] = useState(false);
  // Wrong PINs so far (each shakes the dots), and the moment the backend accepted the payment.
  const [shake, setShake] = useState(0);
  const [confirmed, setConfirmed] = useState<number | null>(null);
  // The PIN step's height, kept by the confirmed view so the sheet does not jump at that moment.
  const root = useRef<HTMLDivElement>(null);
  const still = useStill();
  const notice = useRef<HTMLDivElement>(null);
  const countdown = useCountdown(intent.quote.expiresAt);
  const { quote, recipient } = intent;

  useEffect(() => { onBusy(submitting || confirmed !== null); }, [submitting, confirmed, onBusy]);
  // A new state that needs reading takes focus, so it is announced and the next action is in reach.
  useEffect(() => { if (blocking(problem)) notice.current?.focus(); }, [problem]);
  useEffect(() => { if (rateChange) notice.current?.focus(); }, [rateChange]);

  const setPinValue = (value: string) => {
    setPin(value);
    setAnnouncement(pinAnnouncement(value.length));
    if (problem?.kind === "pin" || problem?.kind === "short") setProblem(null);
  };

  function refused(info: ConfirmErrorInfo, message: string) {
    switch (info.code) {
      case "PIN_INVALID":
        setPin(""); setStage("pin"); setProblem({ kind: "pin", attemptsRemaining: info.attemptsRemaining });
        setShake((count) => count + 1); haptic("error"); padRef.current?.focus();
        return;
      case "PIN_LOCKED": setPin(""); setProblem({ kind: "locked", until: info.lockedUntil }); return;
      case "PIN_NOT_SET": setProblem({ kind: "noPin" }); return;
      case "MFA_REQUIRED": setStage("mfa"); setProblem(null); return;
      case "MFA_INVALID": setCode(""); setStage("mfa"); setProblem({ kind: "mfaInvalid" }); return;
      case "QUOTE_EXPIRED": setProblem({ kind: "expired" }); return;
      case "HASH_MISMATCH": setProblem({ kind: "mismatch" }); return;
      case "LIMIT_EXCEEDED": setProblem({ kind: "limit", message }); return;
    }
  }

  async function submit() {
    if (submitting) return;
    // An expired quote is never sent for confirmation (decision 15).
    if (Date.parse(intent.quote.expiresAt) <= Date.now()) { setProblem({ kind: "expired" }); return; }
    if (pin.length < PIN_MIN) { setProblem({ kind: "short" }); padRef.current?.focus(); return; }
    if (stage === "pin" && intent.requiresMfa) { setStage("mfa"); setProblem(null); return; }
    if (stage === "mfa" && !code.trim()) { setProblem({ kind: "mfaMissing" }); return; }
    setSubmitting(true);
    setProblem(null);
    try {
      const transfer = await api.confirmPaymentIntent({ intentId: intent.id, confirmationHash: intent.confirmationHash, pin, mfaCode: stage === "mfa" ? code.trim() : undefined });
      // The moment it went through: the sheet says so for under a second, then closes. With
      // reduced motion it closes at once; the screen behind says the same thing.
      haptic("success");
      if (!still) {
        setConfirmed(root.current?.offsetHeight ?? 0);
        await new Promise((resolve) => setTimeout(resolve, CONFIRMED_HOLD_MS));
      }
      onConfirmed(transfer);
    } catch (reason) {
      if (reason instanceof PaymentApiError) refused(reason.info, reason.message);
      else setProblem({ kind: "error", message: reason instanceof Error ? reason.message : t("error.generic") });
    } finally {
      setSubmitting(false);
    }
  }

  /** A new quote (after expiry) or the latest slip (after a hash mismatch), shown before confirming again. */
  async function replace(load: () => Promise<PaymentIntent>) {
    setWorking(true);
    try {
      const fresh = await load();
      setOwn(fresh);
      onIntent?.(fresh);
      setRateChange({ before: intent.quote, after: fresh.quote });
      setProblem(null);
      setPin("");
      setCode("");
      setStage("pin");
    } catch (reason) {
      setProblem({ kind: "error", message: reason instanceof Error ? reason.message : t("error.generic") });
    } finally {
      setWorking(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (stage !== "pin" || submitting || blocking(problem) || event.altKey || event.ctrlKey || event.metaKey) return;
    const next = pinKey(pin, event.key);
    if (next !== null) { event.preventDefault(); setPinValue(next); return; }
    // Enter on the pad confirms; on a button it presses that button.
    if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLAnchorElement)) {
      event.preventDefault();
      void submit();
    }
  }

  const pinError = problem?.kind === "short" ? t("pay.confirm.pinShort")
    : problem?.kind !== "pin" ? null
      : problem.attemptsRemaining === undefined ? t("pay.confirm.pinInvalidPlain")
        : problem.attemptsRemaining === 1 ? t("pay.confirm.pinInvalidOne") : t("pay.confirm.pinInvalid", { count: problem.attemptsRemaining });

  if (confirmed !== null) {
    return (
      <div className="pay-confirm pay-confirm--done" role="status" style={{ minBlockSize: confirmed || undefined }}>
        <DialogTitle className="sr-only">{t("pay.confirm.title")}</DialogTitle>
        <SuccessMark />
        <p className="pay-confirm__done">{t("pay.confirm.done")}</p>
        <DialogDescription className="pay-confirm__done-body">{t("pay.confirm.summary", { charge: formatMoney(intent.charge), name: recipient.name })}</DialogDescription>
      </div>
    );
  }

  return (
    <div ref={root} className="pay-confirm" onKeyDown={onKeyDown}>
      <DialogHeader>
        <DialogTitle>{t("pay.confirm.title")}</DialogTitle>
        {/* The one line that matters, then what happens to the money, in plain words. */}
        <DialogDescription className="pay-confirm__summary">
          <span className="pay-confirm__amount">{t("pay.confirm.summary", { charge: formatMoney(intent.charge), name: recipient.name })}</span>
          <span className="pay-confirm__then">
            {t("pay.confirm.summaryGets", { name: recipient.nickname ?? recipient.name.trim().split(/\s+/)[0] ?? recipient.name, amount: money(quote.targetAmount, quote.targetCurrency) })}{" "}
            {intent.paymentMethod.type === "BANK_TRANSFER" ? t("pay.confirm.chargeBank") : t("pay.confirm.chargeCard", { method: intent.paymentMethod.label })}
          </span>
        </DialogDescription>
      </DialogHeader>
      <div className="pay-confirm__flags">
        {!countdown.expired && (
          <p className="pay-slip__lock">
            <Icon name="lock" size={16} />
            <span aria-hidden="true">{countdown.ready ? t("pay.slip.locked", { time: countdown.text }) : t("pay.slip.lockedUntil", { time: formatTime(quote.expiresAt) })}</span>
            <span className="sr-only">{t("pay.slip.lockedUntil", { time: formatTime(quote.expiresAt) })}</span>
          </p>
        )}
        <SimulatedBadge />
      </div>

      {rateChange && !problem && (
        <div ref={notice} tabIndex={-1} className="notice-focus" data-testid="confirm-rate-changed">
          <Notice tone="caution" title={t(rateChange.before.rate !== rateChange.after.rate ? "pay.confirm.rateChangedTitle" : "pay.confirm.rateSameTitle")}>
            <p className="num">
              {rateChange.before.rate !== rateChange.after.rate
                ? t("pay.confirm.rateChanged", { source: quote.sourceCurrency, target: quote.targetCurrency, before: formatRate(rateChange.before.rate), after: formatRate(rateChange.after.rate) })
                : t("pay.confirm.rateSame")}
            </p>
          </Notice>
        </div>
      )}

      {problem && blocking(problem) ? (
        <div ref={notice} tabIndex={-1} className="notice-focus" role="alert">
          <BlockingNotice problem={problem} />
        </div>
      ) : null}

      {problem && blocking(problem) ? (
        <DialogFooter>
          {problem.kind === "expired" && <Button block loading={working} onClick={() => void replace(() => api.refreshPaymentIntent(intent.id))}>{t("pay.confirm.refresh")}</Button>}
          {problem.kind === "mismatch" && <Button block loading={working} onClick={() => void replace(() => api.getPaymentIntent(intent.id))}>{t("pay.confirm.reload")}</Button>}
          {problem.kind === "noPin" && <ButtonLink href={pinHref} block>{t("pay.confirm.setPin")}</ButtonLink>}
          {problem.kind === "limit" && <ButtonLink href={kycHref} block>{t("pay.confirm.upgrade")}</ButtonLink>}
          <Button variant="neutral" block onClick={onClose} disabled={working}>{t("pay.confirm.close")}</Button>
        </DialogFooter>
      ) : stage === "pin" ? (
        <>
          <h3 className="pay-confirm__step">{t("pay.confirm.pinTitle")}</h3>
          <PinPad ref={padRef} value={pin} onValue={setPinValue} disabled={submitting} announcement={announcement} shake={shake}
            describedBy={pinError ? "pay-pin-error" : undefined} />
          {pinError ? (
            <p id="pay-pin-error" className="field__error pay-confirm__error" role="alert">
              <span><span className="sr-only">{t("field.errorPrefix")} </span>{pinError}</span>
            </p>
          ) : null}
          {problem?.kind === "error" && <p className="field__error pay-confirm__error" role="alert">{t("pay.confirm.failed")} {problem.message}</p>}
          {intent.requiresMfa && !pinError && <p className="pay-confirm__ahead">{t("pay.confirm.mfaAhead")}</p>}
          <DialogFooter>
            <Button block loading={submitting} onClick={() => void submit()}>
              {t(submitting ? "pay.confirm.submitting" : intent.requiresMfa ? "pay.confirm.continue" : "pay.confirm.submit")}
            </Button>
            <Button variant="neutral" block onClick={onClose} disabled={submitting}>{t("pay.confirm.cancel")}</Button>
          </DialogFooter>
        </>
      ) : (
        <MfaStep code={code} onCode={(value) => { setCode(value); if (problem?.kind === "mfaMissing" || problem?.kind === "mfaInvalid") setProblem(null); }}
          error={problem?.kind === "mfaMissing" ? t("pay.confirm.mfaMissing") : problem?.kind === "mfaInvalid" ? t("pay.confirm.mfaInvalid") : undefined}
          failure={problem?.kind === "error" ? problem.message : null}
          submitting={submitting} onSubmit={() => void submit()} onBack={() => { setStage("pin"); setProblem(null); }} />
      )}
    </div>
  );
}

/** States that replace the PIN pad: the next step is somewhere else, or a new quote. */
const blocking = (problem: Problem | null) => problem !== null && ["locked", "noPin", "expired", "mismatch", "limit"].includes(problem.kind);

function BlockingNotice({ problem }: { problem: Problem }): ReactNode {
  switch (problem.kind) {
    case "locked":
      return <Notice tone="negative" title={t("pay.confirm.lockedTitle")}><p>{problem.until ? t("pay.confirm.lockedUntil", { time: formatTime(problem.until) }) : t("pay.confirm.lockedLater")}</p></Notice>;
    case "noPin":
      return <Notice tone="caution" title={t("pay.confirm.noPinTitle")}><p>{t("pay.confirm.noPinBody")}</p></Notice>;
    case "expired":
      return <Notice tone="caution" title={t("pay.confirm.expiredTitle")}><p>{t("pay.confirm.expiredBody")}</p></Notice>;
    case "mismatch":
      return <Notice tone="caution" title={t("pay.confirm.mismatchTitle")}><p>{t("pay.confirm.mismatchBody")}</p></Notice>;
    case "limit":
      return <Notice tone="caution" title={t("pay.confirm.limitTitle")}><p>{problem.message}</p></Notice>;
    default:
      return null;
  }
}

function MfaStep({ code, onCode, error, failure, submitting, onSubmit, onBack }: {
  code: string; onCode: (value: string) => void; error?: string; failure: string | null; submitting: boolean; onSubmit: () => void; onBack: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  return (
    <form className="stack" noValidate onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      <h3 className="pay-confirm__step">{t("pay.confirm.mfaTitle")}</h3>
      <p>{t("pay.confirm.mfaBody")}</p>
      <TextField ref={input} id="pay-mfa-code" label={t("pay.confirm.mfaLabel")} inputClassName="input--code" required
        inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" value={code} error={error}
        onValue={(value) => onCode(value.replace(/\D/g, "").slice(0, 8))} />
      {failure && <p className="field__error" role="alert">{t("pay.confirm.failed")} {failure}</p>}
      <DialogFooter>
        <Button type="submit" block loading={submitting}>{t(submitting ? "pay.confirm.submitting" : "pay.confirm.submit")}</Button>
        <Button variant="neutral" block onClick={onBack} disabled={submitting}>{t("pay.confirm.back")}</Button>
      </DialogFooter>
    </form>
  );
}
