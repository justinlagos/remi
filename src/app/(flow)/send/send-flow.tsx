"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar, Button, ButtonLink, Chevron, ErrorState, Icon, MoneyInput, Skeleton, Stepper } from "@/components/ui";
import { api, type Quote, type Recipient, type Transfer } from "@/lib/api";
import { formatMoney, formatRate } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

type Step = "recipient" | "amount" | "review" | "pay";
const ORDER: Step[] = ["recipient", "amount", "review", "pay"];

export function SendFlow() {
  const params = useSearchParams();
  const presetRecipient = params.get("recipient");
  const [chosenStep, setStep] = useState<Step>(presetRecipient ? "amount" : "recipient");
  const [picked, setRecipient] = useState<Recipient | null>(null);
  const [sourceCurrency, setSourceCurrency] = useState(params.get("source") ?? "GBP");
  const [edited, setEdited] = useState<"source" | "target">("source");
  const [amount, setAmount] = useState(params.get("amount") ?? "");
  const [reference, setReference] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const preset = useQuery(() => (presetRecipient ? api.getRecipient(presetRecipient) : Promise.resolve(null)), [presetRecipient]);
  // A recipient picked in the flow wins over one preset in the URL.
  const recipient = picked ?? preset.data ?? null;
  // If the preset recipient cannot be loaded, fall back to choosing one.
  const step: Step = chosenStep === "amount" && !recipient && preset.error ? "recipient" : chosenStep;

  // The Amount step shows a placeholder until a recipient preset in the URL has loaded.
  const headingShown = step !== "amount" || recipient != null;
  // Move focus to the step heading so keyboard and screen reader users land on the new step.
  // Also runs when the heading first appears after that placeholder.
  useEffect(() => { if (headingShown) heading.current?.focus(); }, [step, headingShown]);

  // Adding a recipient from here comes back to this flow with the new recipient chosen.
  const addRecipientHref = "/recipients/new?" + new URLSearchParams({
    return: "send", ...(edited === "source" && amount ? { amount } : {}), source: sourceCurrency,
  }).toString();

  const index = ORDER.indexOf(step);
  const back = () => setStep(ORDER[Math.max(0, index - 1)]!);

  async function confirm() {
    if (!quote || !recipient) return;
    setSubmitting(true);
    setFailure(null);
    try {
      setTransfer(await api.createTransfer({ quoteId: quote.id, recipientId: recipient.id, reference }));
      setStep("pay");
    } catch (reason) {
      setFailure(reason instanceof Error ? reason : new Error("Something went wrong."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <header className="flow__header">
        <div className="cluster">
          {index > 0 && step !== "pay"
            ? <button className="icon-btn" aria-label={t("common.back")} onClick={back}><Icon name="back" /></button>
            : <Link href="/home" className="logo" style={{ padding: 0 }}>{t("app.name")}</Link>}
        </div>
        <Stepper current={index} steps={[t("send.step.recipient"), t("send.step.amount"), t("send.step.review"), t("send.step.pay")]} />
        <Link href="/home" className="icon-btn" aria-label={t("common.close")}><Icon name="close" /></Link>
      </header>
      <main className="flow__main stack stack--lg">
        {step === "recipient" && (
          <RecipientStep heading={heading} addHref={addRecipientHref} onPick={(picked) => { setRecipient(picked); setQuote(null); setStep("amount"); }} />
        )}
        {step === "amount" && (!recipient ? <Skeleton height={200} /> : (
          <AmountStep heading={heading} recipient={recipient} sourceCurrency={sourceCurrency} onSourceCurrency={setSourceCurrency}
            amount={amount} edited={edited} onAmount={(value, side) => { setAmount(value); setEdited(side); }}
            reference={reference} onReference={setReference}
            onContinue={(fresh) => { setQuote(fresh); setStep("review"); }} />
        ))}
        {step === "review" && recipient && quote && (
          <div className="stack stack--lg">
            <div className="center">
              <Avatar name={recipient.name} size="lg" accent />
              <p className="body-large">{t("send.review.gets", { name: recipient.name })}</p>
              <h1 className="display" tabIndex={-1} ref={heading}>{formatMoney({ amount: quote.targetAmount, currency: quote.targetCurrency })}</h1>
            </div>
            <dl className="rows" style={{ margin: 0 }}>
              <ReviewRow label={t("send.review.to")} value={`${recipient.bankName} ${t("recipients.ending", { ending: recipient.accountEnding })}`} onEdit={() => setStep("recipient")} />
              <ReviewRow label={t("send.review.pay")} value={formatMoney({ amount: quote.sourceAmount, currency: quote.sourceCurrency })} onEdit={() => setStep("amount")} />
              <ReviewRow label={t("send.review.fees")} value={formatMoney({ amount: quote.fee.total, currency: quote.sourceCurrency })} />
              <ReviewRow label={t("send.review.arrive")} value={quote.deliveryEstimate} />
              {reference && <ReviewRow label={t("send.review.reference")} value={reference} onEdit={() => setStep("amount")} />}
            </dl>
            {failure && <ErrorState error={failure} />}
            <Button block disabled={submitting} onClick={confirm}>{t("send.review.confirm")}</Button>
          </div>
        )}
        {step === "pay" && transfer && (
          <div className="stack stack--lg">
            <div className="center">
              <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("send.pay.title")}</h1>
              <p className="display">{formatMoney(transfer.sourceAmount)}</p>
            </div>
            <p className="panel">{t("send.pay.body")}</p>
            <div className="stack">
              <ButtonLink href={`/transactions/${transfer.id}`} block>{t("send.pay.view")}</ButtonLink>
              <ButtonLink href="/home" variant="neutral" block>{t("send.pay.done")}</ButtonLink>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

function ReviewRow({ label, value, onEdit }: { label: string; value: string; onEdit?: () => void }) {
  return (
    <div className="row">
      <dt>{label}</dt>
      <dd className="cluster" style={{ margin: 0 }}>
        <span className="row__value num">{value}</span>
        {onEdit && <Button variant="neutral" size="sm" onClick={onEdit} aria-label={`${t("common.edit")}: ${label}`}>{t("common.edit")}</Button>}
      </dd>
    </div>
  );
}

function RecipientStep({ heading, addHref, onPick }: { heading: React.RefObject<HTMLHeadingElement | null>; addHref: string; onPick: (recipient: Recipient) => void }) {
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const query = useQuery(() => api.getRecipients(term), [term]);
  return (
    <div className="stack stack--lg">
      <h1 className="title-screen" tabIndex={-1} ref={heading} style={{ textAlign: "center" }}>{t("send.recipient.title")}</h1>
      <div>
        <label className="sr-only" htmlFor="send-search">{t("common.search")}</label>
        <input id="send-search" className="input" type="search" placeholder={t("recipients.searchPlaceholder")} value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      <ButtonLink href={addHref} variant="secondary" block><Icon name="plus" />{t("recipients.add")}</ButtonLink>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <Skeleton count={4} /> :
        query.data.length === 0 ? <p>{t(term.trim() ? "recipients.empty" : "recipients.none")}</p> : (
          <ul>
            {query.data.map((recipient) => (
              <li key={recipient.id}>
                <button className="list-item" onClick={() => onPick(recipient)}>
                  <Avatar name={recipient.name} />
                  <span className="list-item__body">
                    <span className="list-item__title" style={{ display: "block" }}>{recipient.name}</span>
                    <span>{recipient.bankName} {t("recipients.ending", { ending: recipient.accountEnding })} · {recipient.currency}</span>
                  </span>
                  <Chevron />
                </button>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}

function AmountStep(props: {
  heading: React.RefObject<HTMLHeadingElement | null>; recipient: Recipient;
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
  const settled = !quote.loading && debounced === amount ? quote.data ?? null : null;
  const shown = quote.data && value > 0 ? quote.data : null;
  const sourceText = edited === "source" ? amount : shown ? shown.sourceAmount.toFixed(2) : "";
  const targetText = edited === "target" ? amount : shown ? shown.targetAmount.toFixed(2) : "";

  return (
    <div className="stack stack--lg">
      <h1 className="title-screen" tabIndex={-1} ref={heading} style={{ textAlign: "center" }}>{t("send.amount.title")}</h1>
      <div className="stack">
        <MoneyInput id="send-from" label={t("send.amount.from")} value={sourceText} currency={sourceCurrency} currencies={currencies.data}
          onValue={(next) => onAmount(next, "source")} onCurrency={onSourceCurrency} />
        <MoneyInput id="send-to" label={`${recipient.name} gets`} value={targetText} currency={recipient.currency}
          onValue={(next) => onAmount(next, "target")} />
      </div>
      <div aria-live="polite">
        {quote.error ? <p role="alert" style={{ color: "var(--color-sentiment-negative)" }}>{quote.error.message}</p> : shown ? (
          <dl className="rows" style={{ margin: 0 }}>
            <div className="row"><dt>{t("send.amount.fee")}</dt><dd className="row__value num" style={{ margin: 0 }}>{formatMoney({ amount: shown.fee.total, currency: shown.sourceCurrency })}</dd></div>
            <div className="row"><dt>{t("send.amount.rate")}</dt><dd className="row__value num" style={{ margin: 0 }}>1 {shown.sourceCurrency} = {formatRate(shown.rate)} {shown.targetCurrency}</dd></div>
            <div className="row"><dt>{t("send.amount.arrives")}</dt><dd className="row__value" style={{ margin: 0 }}>{shown.deliveryEstimate}</dd></div>
          </dl>
        ) : <p className="panel">{t("send.amount.hint")}</p>}
      </div>
      <div className="field">
        <label className="field__label" htmlFor="send-reference">{t("send.amount.reference")}</label>
        <input id="send-reference" className="input" maxLength={35} value={reference} onChange={(event) => onReference(event.target.value)} />
      </div>
      <Button block disabled={!settled} onClick={() => settled && onContinue(settled)}>{t("common.continue")}</Button>
    </div>
  );
}
