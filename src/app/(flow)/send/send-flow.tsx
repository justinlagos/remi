"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefCallback, type RefObject } from "react";
import { Notice } from "@/components/form";
import { Logo, LogoSymbol } from "@/components/logo";
import { EmptyState, RowsSkeleton, SearchField } from "@/components/page";
import { type StepDirection } from "@/components/primitives/motion-tokens";
import { StepTransition } from "@/components/primitives/step";
import { Avatar, Button, ButtonLink, Chevron, ErrorState, Icon, MoneyInput, Skeleton, StatusBadge, Stepper, SuccessMark } from "@/components/ui";
import { api, isExpiredQuote, type Quote, type Recipient, type Transfer } from "@/lib/api";
import { formatDate, formatMoney, formatRate, formatTime } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

type Step = "recipient" | "amount" | "review" | "done";
const ORDER: Step[] = ["recipient", "amount", "review", "done"];
/** Each step's h1 takes focus as it appears, so keyboard and screen reader users land on the new step. */
type Heading = RefCallback<HTMLHeadingElement>;
type Failure = { title: string; error: Error };
/** The quote that expired on the Review step and the one that replaced it. */
type RateChange = { before: Quote; after: Quote };

const asError = (reason: unknown) => (reason instanceof Error ? reason : new Error(t("error.generic")));
const money = (amount: number, currency: string) => formatMoney({ amount, currency });
const rateText = (quote: Quote) => t("send.amount.rateValue", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency });

export function SendFlow() {
  const params = useSearchParams();
  const presetRecipient = params.get("recipient");
  const [chosenStep, setChosenStep] = useState<Step>(presetRecipient ? "amount" : "recipient");
  const [direction, setDirection] = useState<StepDirection>("forward");
  const [picked, setRecipient] = useState<Recipient | null>(null);
  const [sourceCurrency, setSourceCurrency] = useState(params.get("source") ?? "GBP");
  const [edited, setEdited] = useState<"source" | "target">("source");
  const [amount, setAmount] = useState(params.get("amount") ?? "");
  const [reference, setReference] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [rateChange, setRateChange] = useState<RateChange | null>(null);
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const heading = useCallback<Heading>((node) => { node?.focus({ preventScroll: true }); }, []);
  const changedNotice = useRef<HTMLDivElement>(null);

  const preset = useQuery(() => (presetRecipient ? api.getRecipient(presetRecipient) : Promise.resolve(null)), [presetRecipient]);
  // A recipient picked in the flow wins over one preset in the URL.
  const recipient = picked ?? preset.data ?? null;
  // If the preset recipient cannot be loaded, fall back to choosing one.
  const step: Step = chosenStep === "amount" && !recipient && preset.error ? "recipient" : chosenStep;

  // Each step starts at the top: the header is sticky and the last step may have been scrolled.
  // (The Amount step shows a placeholder until a recipient preset in the URL has loaded; its
  // heading takes focus when it appears.)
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
    setChosenStep(next);
  }

  /** Same amount on the side the user typed, at a fresh rate. The user then reviews again. */
  async function requote(expired: Quote) {
    try {
      const fresh = await api.createQuote({
        sourceCurrency: expired.sourceCurrency, targetCurrency: expired.targetCurrency,
        ...(edited === "source" ? { sourceAmount: expired.sourceAmount } : { targetAmount: expired.targetAmount }),
      });
      setQuote(fresh);
      setRateChange({ before: expired, after: fresh });
    } catch (reason) {
      setFailure({ title: t("send.review.requoteFailed"), error: asError(reason) });
    }
  }

  async function confirm() {
    if (!quote || !recipient) return;
    setSubmitting(true);
    setFailure(null);
    try {
      // An expired quote is never sent: get a new one and ask the user to review it.
      if (Date.parse(quote.expiresAt) <= Date.now()) { await requote(quote); return; }
      try {
        setTransfer(await api.createTransfer({ quoteId: quote.id, recipientId: recipient.id, reference }));
        go("done");
      } catch (reason) {
        // The backend's clock decides in the end: 410 means the quote expired there.
        if (isExpiredQuote(reason)) await requote(quote);
        else setFailure({ title: t("send.review.failed"), error: asError(reason) });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <header className="flow__header">
        <div>
          {index > 0 && step !== "done"
            ? <button className="icon-btn" aria-label={t("common.back")} onClick={() => go(ORDER[Math.max(0, index - 1)]!)}><Icon name="back" /></button>
            : <Link href="/home" className="brand-link"><Logo height={24} className="brand--wide" /><LogoSymbol size={32} className="brand--narrow" /></Link>}
        </div>
        <Stepper current={index} steps={[t("send.step.recipient"), t("send.step.amount"), t("send.step.review"), t("send.step.done")]} />
        <Link href="/home" className="icon-btn" aria-label={t("common.close")}><Icon name="close" /></Link>
      </header>
      <main className="flow__main">
        {/* Keyed by step so each new step travels in along the brand angle: forward up and to the
            right, back the other way. */}
        <StepTransition stepKey={step} direction={direction} className="step stack stack--lg">
          {step === "recipient" && (
            <RecipientStep heading={heading} addHref={addRecipientHref} onPick={(next) => { setRecipient(next); setQuote(null); go("amount"); }} />
          )}
          {step === "amount" && (!recipient ? <Skeleton height={320} /> : (
            <AmountStep heading={heading} recipient={recipient} sourceCurrency={sourceCurrency} onSourceCurrency={setSourceCurrency}
              amount={amount} edited={edited} onAmount={(value, side) => { setAmount(value); setEdited(side); }}
              reference={reference} onReference={setReference}
              onContinue={(fresh) => { setQuote(fresh); go("review"); }} />
          ))}
          {step === "review" && recipient && quote && (
            <ReviewStep heading={heading} recipient={recipient} quote={quote} reference={reference} rateChange={rateChange}
              changedNotice={changedNotice} failure={failure} submitting={submitting} onEdit={go} onConfirm={() => void confirm()} />
          )}
          {step === "done" && recipient && transfer && (
            <DoneStep heading={heading} recipient={recipient} transfer={transfer} quote={quote} />
          )}
        </StepTransition>
      </main>
    </>
  );
}

function Row({ label, children, onEdit, editLabel, variant }: { label: string; children: ReactNode; onEdit?: () => void; editLabel?: string; variant?: "sub" | "total" }) {
  return (
    <div className={variant ? `row row--${variant}` : "row"}>
      <dt>{label}</dt>
      <dd className="row__end">
        <span className="row__value">{children}</span>
        {onEdit && <Button variant="neutral" size="sm" onClick={onEdit} aria-label={t("common.editLabel", { label: editLabel ?? label })}>{t("common.edit")}</Button>}
      </dd>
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
  reference: string; onReference: (value: string) => void; onContinue: (quote: Quote) => void;
}) {
  const { heading, recipient, sourceCurrency, onSourceCurrency, amount, edited, onAmount, reference, onReference, onContinue } = props;
  const currencies = useQuery(() => api.getCurrencies(), []);
  const debounced = useDebounced(amount);
  const value = Number(debounced);
  const quote = useQuery(
    () => value > 0
      ? api.createQuote({ sourceCurrency, targetCurrency: recipient.currency, ...(edited === "source" ? { sourceAmount: value } : { targetAmount: value }) })
      : Promise.resolve(null),
    [value, edited, sourceCurrency, recipient.currency],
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

  return (
    <>
      <h1 className="title-screen text-center" tabIndex={-1} ref={heading}>{t("send.amount.title")}</h1>
      <div className="stack">
        <MoneyInput id="send-from" label={t("send.amount.from")} value={sourceText} currency={sourceCurrency} currencies={currencies.data}
          onValue={(next) => onAmount(next, "source")} onCurrency={onSourceCurrency} error={edited === "source" ? error : undefined}
          busy={working && edited === "target" && !sourceText} />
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
      <Button block disabled={!settled} onClick={() => settled && onContinue(settled)}>{t("common.continue")}</Button>
    </>
  );
}

function ReviewStep(props: {
  heading: Heading; recipient: Recipient; quote: Quote; reference: string; rateChange: RateChange | null;
  changedNotice: RefObject<HTMLDivElement | null>; failure: Failure | null; submitting: boolean;
  onEdit: (step: Step) => void; onConfirm: () => void;
}) {
  const { heading, recipient, quote, reference, rateChange, changedNotice, failure, submitting, onEdit, onConfirm } = props;
  const source = (amount: number) => money(amount, quote.sourceCurrency);
  const rateMoved = rateChange != null && rateChange.before.rate !== rateChange.after.rate;
  return (
    <>
      <div className="stack stack--sm text-center">
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("send.review.title")}</h1>
        <p>{t("send.review.lead")}</p>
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
      <div className="review-hero">
        <Avatar name={recipient.name} size="lg" accent />
        <p>{t("send.review.gets", { name: recipient.name })}</p>
        <p className="display">{money(quote.targetAmount, quote.targetCurrency)}</p>
      </div>
      <dl className="rows">
        <Row label={t("send.review.recipient")} onEdit={() => onEdit("recipient")}>
          <span className="block">{recipient.name}</span>
          <span className="caption text-secondary">{recipient.bankName} {t("recipients.ending", { ending: recipient.accountEnding })} · {recipient.currency}</span>
        </Row>
        <Row label={t("send.review.send")} onEdit={() => onEdit("amount")}>{source(quote.sourceAmount)}</Row>
        {quote.fee.items.map((item) => <Row key={item.label} variant="sub" label={item.label}>{source(item.amount)}</Row>)}
        <Row label={t("send.review.fees")}>{source(quote.fee.total)}</Row>
        <Row variant="total" label={t("send.review.total")}>{source(quote.sourceAmount)}</Row>
        <Row label={t("send.review.rate")}>
          <span className="block">{rateText(quote)}</span>
          <span className="caption text-secondary">{t("send.review.heldUntil", { time: formatTime(quote.expiresAt) })}</span>
        </Row>
        <Row label={t("send.review.arrive")}>{quote.deliveryEstimate}</Row>
        {reference && <Row label={t("send.review.reference")} onEdit={() => onEdit("amount")}>{reference}</Row>}
      </dl>
      {failure && <ErrorState title={failure.title} error={failure.error} />}
      <Button block loading={submitting} onClick={onConfirm}>{t("send.review.confirm")}</Button>
    </>
  );
}

function DoneStep({ heading, recipient, transfer, quote }: { heading: Heading; recipient: Recipient; transfer: Transfer; quote: Quote | null }) {
  return (
    <>
      <div className="center stack">
        <SuccessMark />
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("send.done.title")}</h1>
        <p className="body-large">{t("send.done.body")}</p>
      </div>
      <dl className="card rows">
        <Row label={t("send.done.status")}><StatusBadge status={transfer.status} /></Row>
        <Row label={t("send.review.recipient")}>{recipient.name}</Row>
        <Row label={t("send.review.send")}>{formatMoney(transfer.sourceAmount)}</Row>
        {quote && <Row label={t("send.review.fees")}>{money(quote.fee.total, quote.sourceCurrency)}</Row>}
        {quote && <Row label={t("send.review.rate")}>{rateText(quote)}</Row>}
        <Row label={t("send.review.gets", { name: recipient.name })}>{formatMoney(transfer.targetAmount)}</Row>
        {transfer.reference && <Row label={t("send.review.reference")}>{transfer.reference}</Row>}
        <Row label={t("send.done.date")}>{formatDate(transfer.createdAt)} {formatTime(transfer.createdAt)}</Row>
      </dl>
      <div className="stack">
        <ButtonLink href={`/transactions/${transfer.id}`} block>{t("send.done.view")}</ButtonLink>
        <ButtonLink href="/home" variant="neutral" block>{t("send.done.home")}</ButtonLink>
      </div>
    </>
  );
}
