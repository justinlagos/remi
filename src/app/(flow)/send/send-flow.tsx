"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefCallback, type RefObject } from "react";
import { Notice } from "@/components/form";
import { Logo, LogoSymbol } from "@/components/logo";
import { EmptyState, RowsSkeleton, SearchField } from "@/components/page";
import { ConfirmSheet, PaymentMethodPicker, PaymentSlip, TransferTimeline } from "@/components/pay";
import { type StepDirection } from "@/components/primitives/motion-tokens";
import { StepTransition } from "@/components/primitives/step";
import { Avatar, Button, ButtonLink, Chevron, ErrorState, Icon, MoneyInput, Skeleton, Stepper, SuccessMark } from "@/components/ui";
import { api, type PaymentIntent, type PaymentMethod, type Quote, type Recipient, type TransferDetail } from "@/lib/api";
import { formatMoney, formatRate } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

type Step = "recipient" | "amount" | "pay" | "review" | "status" | "done";
const ORDER: Step[] = ["recipient", "amount", "pay", "review", "status", "done"];
/** Each step's h1 takes focus as it appears, so keyboard and screen reader users land on the new step. */
type Heading = RefCallback<HTMLHeadingElement>;
type Failure = { title: string; error: Error };
/** The quote that expired on the Review step and the one that replaced it. */
type RateChange = { before: Quote; after: Quote };

const asError = (reason: unknown) => (reason instanceof Error ? reason : new Error(t("error.generic")));
const money = (amount: number, currency: string) => formatMoney({ amount, currency });
const rateText = (quote: Quote) => t("send.amount.rateValue", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency });
const ENDED = ["FAILED", "REFUNDED", "CANCELLED"];

/**
 * The classic send flow (Remi Boost): recipient, amount (an indicative quote), how to pay, the
 * payment slip (a payment intent with a locked quote, confirmed with the PIN in ConfirmSheet), the
 * live status, then done. Every figure comes from the backend.
 */
export function SendFlow() {
  const params = useSearchParams();
  const presetRecipient = params.get("recipient");
  // A slip made elsewhere (Send again in Activity) opens on Review.
  const presetIntent = params.get("intent");
  const [chosenStep, setChosenStep] = useState<Step>(presetIntent ? "review" : presetRecipient ? "amount" : "recipient");
  const [direction, setDirection] = useState<StepDirection>("forward");
  const [picked, setRecipient] = useState<Recipient | null>(null);
  const [sourceCurrency, setSourceCurrency] = useState(params.get("source") ?? "GBP");
  const [edited, setEdited] = useState<"source" | "target">("source");
  const [amount, setAmount] = useState(params.get("amount") ?? "");
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [rateChange, setRateChange] = useState<RateChange | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [transfer, setTransfer] = useState<TransferDetail | null>(null);
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const heading = useCallback<Heading>((node) => { node?.focus({ preventScroll: true }); }, []);
  const changedNotice = useRef<HTMLDivElement>(null);

  const preset = useQuery(() => (presetRecipient ? api.getRecipient(presetRecipient) : Promise.resolve(null)), [presetRecipient]);
  const presetSlip = useQuery(() => (presetIntent ? api.getPaymentIntent(presetIntent) : Promise.resolve(null)), [presetIntent]);
  // The slip fills the flow once; from then on the flow owns its state.
  const [seeded, setSeeded] = useState<string | null>(null);
  if (presetSlip.data && seeded !== presetSlip.data.id) {
    const slip = presetSlip.data;
    setSeeded(slip.id);
    setRecipient(slip.recipient);
    setSourceCurrency(slip.quote.sourceCurrency);
    setAmount(String(slip.quote.sourceAmount));
    setEdited("source");
    setReference(slip.reference ?? "");
    setMethod(slip.paymentMethod);
    setIntent(slip);
  }
  // A recipient picked in the flow wins over one preset in the URL.
  const recipient = picked ?? preset.data ?? null;
  // If the preset recipient cannot be loaded, fall back to choosing one.
  const step: Step = chosenStep === "amount" && !recipient && preset.error ? "recipient" : chosenStep;

  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);
  // A new quote replaced an expired one: say so first.
  useEffect(() => { if (rateChange) changedNotice.current?.focus(); }, [rateChange]);

  // Adding a recipient from here comes back to this flow with the new recipient chosen.
  const addRecipientHref = "/recipients/new?" + new URLSearchParams({
    return: "send", ...(edited === "source" && amount ? { amount } : {}), source: sourceCurrency,
  }).toString();

  const index = ORDER.indexOf(step);
  function go(next: Step) {
    setDirection(ORDER.indexOf(next) < index ? "back" : "forward");
    setFailure(null);
    if (next !== "review") setRateChange(null);
    // Leaving the slip unconfirmed: it is no longer wanted.
    if (ORDER.indexOf(next) < ORDER.indexOf("review") && intent?.status === "OPEN") void api.cancelPaymentIntent(intent.id).catch(() => undefined);
    setChosenStep(next);
  }

  async function createIntent() {
    if (!recipient || !method) return;
    setWorking(true);
    setFailure(null);
    try {
      const value = Number(amount);
      const created = await api.createPaymentIntent({
        recipientId: recipient.id, sourceCurrency, paymentMethodId: method.id, reference: reference.trim() || undefined, channel: "CLASSIC",
        ...(edited === "source" ? { sourceAmount: value } : { targetAmount: value }),
      });
      setIntent(created);
      setRateChange(null);
      go("review");
    } catch (reason) {
      setFailure({ title: t("pay.send.review.failed"), error: asError(reason) });
    } finally {
      setWorking(false);
    }
  }

  /** The same amount on the side the user typed, at a fresh rate. The user then reviews again (decision 15). */
  async function requote() {
    if (!intent) return;
    setWorking(true);
    setFailure(null);
    try {
      const fresh = await api.refreshPaymentIntent(intent.id);
      setRateChange({ before: intent.quote, after: fresh.quote });
      setIntent(fresh);
    } catch (reason) {
      setFailure({ title: t("send.review.requoteFailed"), error: asError(reason) });
    } finally {
      setWorking(false);
    }
  }

  function openConfirm() {
    if (!intent) return;
    // An expired quote is never confirmed: get a new one and ask the user to check it.
    if (Date.parse(intent.quote.expiresAt) <= Date.now()) { void requote(); return; }
    setConfirming(true);
  }

  function onTransfer(next: TransferDetail) {
    setTransfer(next);
    if (next.status === "COMPLETED") go("done");
  }

  const steps = [t("send.step.recipient"), t("send.step.amount"), t("pay.send.step.pay"), t("send.step.review"), t("pay.send.step.status")];
  return (
    <>
      <header className="flow__header">
        <div>
          {index > 0 && index < ORDER.indexOf("status")
            ? <button className="icon-btn" aria-label={t("common.back")} onClick={() => go(ORDER[index - 1]!)}><Icon name="back" /></button>
            : <Link href="/home" className="brand-link"><Logo height={24} className="brand--wide" /><LogoSymbol size={32} className="brand--narrow" /></Link>}
        </div>
        <Stepper current={Math.min(index, steps.length)} steps={steps} />
        <Link href="/home" className="icon-btn" aria-label={t("common.close")}><Icon name="close" /></Link>
      </header>
      <main className="flow__main">
        <StepTransition stepKey={step} direction={direction} className="step stack stack--lg">
          {step === "recipient" && (
            <RecipientStep heading={heading} addHref={addRecipientHref} onPick={(next) => { setRecipient(next); go("amount"); }} />
          )}
          {step === "amount" && (!recipient ? <Skeleton height={320} /> : (
            <AmountStep heading={heading} recipient={recipient} sourceCurrency={sourceCurrency} onSourceCurrency={setSourceCurrency}
              amount={amount} edited={edited} onAmount={(value, side) => { setAmount(value); setEdited(side); }}
              reference={reference} onReference={setReference}
              onContinue={(source) => { setSourceCurrency(source); go("pay"); }} onChooseAnother={() => go("recipient")} />
          ))}
          {step === "pay" && (
            <>
              <div className="stack stack--sm text-center">
                <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("pay.send.pay.title")}</h1>
                <p>{t("pay.send.pay.lead")}</p>
              </div>
              <PaymentMethodPicker value={method?.id ?? null} onChange={setMethod} />
              {failure && <ErrorState title={failure.title} error={failure.error} />}
              <Button block loading={working} disabled={!method} onClick={() => void createIntent()}>{t("common.continue")}</Button>
            </>
          )}
          {step === "review" && !intent && (presetSlip.error
            ? <ErrorState title={t("pay.send.review.failed")} error={presetSlip.error} onRetry={presetSlip.reload} />
            : <Skeleton height={320} label={t("pay.send.review.creating")} />)}
          {step === "review" && intent && (
            <ReviewStep heading={heading} intent={intent} rateChange={rateChange} changedNotice={changedNotice} failure={failure}
              refreshing={working} onEdit={() => go("amount")} onConfirm={openConfirm} onRefresh={() => void requote()} />
          )}
          {step === "status" && recipient && transfer && (
            <>
              <div className="stack stack--sm text-center">
                <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("pay.send.status.title", { name: recipient.name })}</h1>
                <p>{t("pay.send.status.lead")}</p>
              </div>
              <TransferTimeline id={transfer.id} transfer={transfer} onChange={onTransfer} />
              <div className="pay-send__links">
                {ENDED.includes(transfer.status) && <Button block onClick={() => { setTransfer(null); setIntent(null); go("amount"); }}>{t("pay.send.status.again")}</Button>}
                <ButtonLink href={`/transactions/${transfer.id}`} variant={ENDED.includes(transfer.status) ? "neutral" : "secondary"} block>{t("pay.send.status.activity")}</ButtonLink>
              </div>
            </>
          )}
          {step === "done" && recipient && transfer && <DoneStep heading={heading} recipient={recipient} transfer={transfer} />}
        </StepTransition>
        {intent && <ConfirmSheet intent={intent} open={confirming} onOpenChange={setConfirming} onIntent={setIntent}
          onConfirmed={(started) => { setTransfer(started); go("status"); }} />}
      </main>
    </>
  );
}

function Row({ label, children, variant }: { label: string; children: ReactNode; variant?: "sub" | "total" }) {
  return (
    <div className={variant ? `row row--${variant}` : "row"}>
      <dt>{label}</dt>
      <dd className="row__end"><span className="row__value">{children}</span></dd>
    </div>
  );
}

function RecipientStep({ heading, addHref, onPick }: { heading: Heading; addHref: string; onPick: (recipient: Recipient) => void }) {
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const query = useQuery(() => api.getRecipients(term), [term]);
  return (
    <>
      <h1 className="title-screen text-center" tabIndex={-1} ref={heading}>{t("send.recipient.title")}</h1>
      <div className="stack">
        <SearchField id="send-search" placeholder={t("recipients.searchPlaceholder")} value={search} onValue={setSearch} />
        <ButtonLink href={addHref} variant="secondary" block><Icon name="plus" />{t("recipients.add")}</ButtonLink>
      </div>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <RowsSkeleton count={4} figure={false} /> :
        query.data.length === 0 ? <EmptyState icon={term.trim() ? "search" : "people"} title={t(term.trim() ? "recipients.empty" : "recipients.none")}
          body={t(term.trim() ? "recipients.emptyBody" : "recipients.noneFlowBody")} /> : (
          <ul className="enter">
            {query.data.map((recipient) => (
              <li key={recipient.id}>
                <button className="list-item" onClick={() => onPick(recipient)}>
                  <Avatar name={recipient.name} accent />
                  <span className="list-item__body">
                    <span className="list-item__title">{recipient.name}</span>
                    <span className="list-item__meta">{recipient.bankName} {t("recipients.ending", { ending: recipient.accountEnding })} · {recipient.currency}</span>
                  </span>
                  <Chevron />
                </button>
              </li>
            ))}
          </ul>
        )}
    </>
  );
}

function AmountStep(props: {
  heading: Heading; recipient: Recipient;
  sourceCurrency: string; onSourceCurrency: (currency: string) => void;
  amount: string; edited: "source" | "target"; onAmount: (value: string, side: "source" | "target") => void;
  reference: string; onReference: (value: string) => void; onContinue: (sourceCurrency: string) => void; onChooseAnother: () => void;
}) {
  const { heading, recipient, sourceCurrency, onSourceCurrency, amount, edited, onAmount, reference, onReference, onContinue, onChooseAnother } = props;
  const corridors = useQuery(() => api.getCorridors(), []);
  // The currencies that can be sent to this recipient's currency and kind of account.
  const sources = corridors.data?.filter((corridor) => corridor.targetCurrency === recipient.currency && corridor.payoutTypes.includes(recipient.payoutType))
    .map((corridor) => corridor.sourceCurrency);
  const source = sources?.includes(sourceCurrency) ? sourceCurrency : sources?.[0] ?? null;
  const debounced = useDebounced(amount);
  const value = Number(debounced);
  const quote = useQuery(
    () => value > 0 && source
      ? api.createQuote({ sourceCurrency: source, targetCurrency: recipient.currency, ...(edited === "source" ? { sourceAmount: value } : { targetAmount: value }) })
      : Promise.resolve(null),
    [value, edited, source, recipient.currency],
  );
  const pending = quote.loading || debounced !== amount;
  const error = !pending && quote.error ? quote.error.message : undefined;
  // useQuery keeps the last good result through an error, so never continue with it.
  const settled = !pending && !error ? quote.data ?? null : null;
  const shown = quote.data && value > 0 && !error ? quote.data : null;
  const sourceText = edited === "source" ? amount : shown ? shown.sourceAmount.toFixed(2) : "";
  const targetText = edited === "target" ? amount : shown ? shown.targetAmount.toFixed(2) : "";
  // The side the user did not type in waits on the quote: show it as loading, not as an empty "0.00".
  const working = pending && Number(amount) > 0;

  const title = <h1 className="title-screen text-center" tabIndex={-1} ref={heading}>{t("send.amount.title")}</h1>;
  if (corridors.error) return <>{title}<ErrorState error={corridors.error} onRetry={corridors.reload} /></>;
  if (!sources) return <>{title}<Skeleton height={320} /></>;
  if (!source) {
    return (
      <>
        {title}
        <Notice tone="caution" title={t("pay.send.amount.noCorridor")}><p>{t("pay.send.amount.noCorridorBody", { currency: recipient.currency })}</p></Notice>
        <Button variant="secondary" block onClick={onChooseAnother}>{t("common.back")}</Button>
      </>
    );
  }
  return (
    <>
      {title}
      <div className="stack">
        <MoneyInput id="send-from" label={t("send.amount.from")} value={sourceText} currency={source} currencies={sources}
          onValue={(next) => onAmount(next, "source")} onCurrency={sources.length > 1 ? onSourceCurrency : undefined}
          error={edited === "source" ? error : undefined} busy={working && edited === "target" && !sourceText} />
        <MoneyInput id="send-to" label={t("send.amount.recipientGets", { name: recipient.name })} value={targetText} currency={recipient.currency}
          onValue={(next) => onAmount(next, "target")} error={edited === "target" ? error : undefined}
          busy={working && edited === "source" && !targetText} />
      </div>
      {/* Every charge, the rate and the arrival estimate before the user goes on (no drip pricing). */}
      <div aria-live="polite" className="stack stack--sm">
        {shown && !error ? (
          <>
            <dl className="rows">
              {shown.fee.items.map((item) => <Row key={item.label} variant="sub" label={item.label}>{money(item.amount, shown.sourceCurrency)}</Row>)}
              <Row label={t("send.amount.fee")}>{money(shown.fee.total, shown.sourceCurrency)}</Row>
              <Row label={t("send.amount.rate")}>{rateText(shown)}</Row>
              <Row label={t("send.amount.arrives")}>{shown.deliveryEstimate}</Row>
            </dl>
            <p className="caption">{t("send.amount.feesIncluded")}</p>
          </>
        ) : !error && <p className="panel">{pending && value > 0 ? t("send.amount.quoting") : t("send.amount.hint")}</p>}
      </div>
      <div className="field">
        <label className="field__label" htmlFor="send-reference">{t("send.amount.reference")}</label>
        <input id="send-reference" className="input" maxLength={35} value={reference} onChange={(event) => onReference(event.target.value)} />
      </div>
      <Button block disabled={!settled} onClick={() => settled && onContinue(source)}>{t("common.continue")}</Button>
    </>
  );
}

function ReviewStep(props: {
  heading: Heading; intent: PaymentIntent; rateChange: RateChange | null;
  changedNotice: RefObject<HTMLDivElement | null>; failure: Failure | null; refreshing: boolean;
  onEdit: () => void; onConfirm: () => void; onRefresh: () => void;
}) {
  const { heading, intent, rateChange, changedNotice, failure, refreshing, onEdit, onConfirm, onRefresh } = props;
  const rateMoved = rateChange != null && rateChange.before.rate !== rateChange.after.rate;
  const { quote } = intent;
  return (
    <>
      <div className="stack stack--sm text-center">
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("pay.send.review.title")}</h1>
        <p>{t("pay.send.review.lead")}</p>
      </div>
      {rateChange && (
        <div ref={changedNotice} tabIndex={-1} className="notice-focus" data-testid="rate-changed">
          <Notice tone="caution" title={t(rateMoved ? "send.rateChanged.title" : "send.rateChanged.sameTitle")}>
            <p>{t("send.rateChanged.body")}</p>
            {rateMoved && (
              <p className="bold text-primary num">
                {t("send.rateChanged.compare", { source: quote.sourceCurrency, target: quote.targetCurrency, before: formatRate(rateChange.before.rate), after: formatRate(rateChange.after.rate) })}
              </p>
            )}
          </Notice>
        </div>
      )}
      <PaymentSlip intent={intent} onEdit={onEdit} onConfirm={onConfirm} onRefresh={onRefresh} refreshing={refreshing} />
      {failure && <ErrorState title={failure.title} error={failure.error} />}
    </>
  );
}

function DoneStep({ heading, recipient, transfer }: { heading: Heading; recipient: Recipient; transfer: TransferDetail }) {
  return (
    <>
      <div className="center stack">
        <SuccessMark />
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("pay.send.done.title")}</h1>
        <p className="body-large">{t("pay.send.done.body", { name: recipient.name, amount: formatMoney(transfer.targetAmount) })}</p>
      </div>
      <dl className="card rows">
        <Row label={t("pay.slip.gets", { name: recipient.name })}>{formatMoney(transfer.targetAmount)}</Row>
        <Row label={t("pay.slip.send")}>{formatMoney(transfer.sourceAmount)}</Row>
        <Row label={t("pay.slip.fees")}>{money(transfer.fee.total, transfer.sourceAmount.currency)}</Row>
        <Row label={t("pay.slip.rate")}>{t("send.amount.rateValue", { source: transfer.sourceAmount.currency, rate: formatRate(transfer.rate), target: transfer.targetAmount.currency })}</Row>
        <Row label={t("pay.slip.payWith")}>{transfer.paymentMethod.label}</Row>
        {transfer.reference && <Row label={t("pay.slip.reference")}>{transfer.reference}</Row>}
      </dl>
      <div className="pay-send__links">
        {/* The receipt screen is built with the Activity area; until then the link is not prefetched. */}
        <ButtonLink href={`/transactions/${transfer.id}/receipt`} prefetch={false} block><Icon name="receipt" />{t("pay.send.done.receipt")}</ButtonLink>
        <ButtonLink href={`/transactions/${transfer.id}`} variant="secondary" block>{t("pay.send.done.activity")}</ButtonLink>
        <ButtonLink href="/home" variant="neutral" block>{t("pay.send.done.home")}</ButtonLink>
      </div>
    </>
  );
}
