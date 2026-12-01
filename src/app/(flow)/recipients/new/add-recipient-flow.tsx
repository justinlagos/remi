"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent, type RefCallback } from "react";
import { flushSync } from "react-dom";
import { NameCheckOutcome, RecipientTags, accountLine, useNameCheck, type CheckState } from "@/components/account";
import { TextField } from "@/components/form";
import { Logo, LogoSymbol } from "@/components/logo";
import { EmptyState, RowsSkeleton } from "@/components/page";
import { type StepDirection } from "@/components/primitives/motion-tokens";
import { SegmentedControl } from "@/components/primitives/segmented-control";
import { StepTransition } from "@/components/primitives/step";
import { RequirementField } from "@/components/requirement-field";
import { Avatar, Button, ButtonLink, Chevron, CurrencyMark, ErrorState, Icon, Skeleton, Stepper } from "@/components/ui";
import { api, type PayoutType, type Recipient, type RecipientField, type RecipientRequest, type RecipientRequirements } from "@/lib/api";
import { cleanValues, displayValue, validateFields, type FieldRules } from "@/lib/field-validation";
import { currencyName } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";

type Step = "currency" | "details" | "check" | "done";
const WITH_CHECK: Step[] = ["currency", "details", "check", "done"];
const WITHOUT_CHECK: Step[] = ["currency", "details", "done"];
const STEP_LABEL: Record<Step, MessageKey> = {
  currency: "addRecipient.step.currency", details: "addRecipient.step.details", check: "addRecipient.step.check", done: "addRecipient.step.done",
};
/** Each step's h1 takes focus as it appears, so keyboard and screen reader users land on the new step. */
type Heading = RefCallback<HTMLHeadingElement>;

/** The name is asked for every currency, so its rule lives here and not in the requirements response. */
const NAME_FIELD: FieldRules = { key: "name", label: t("addRecipient.details.name"), type: "text", required: true, maxLength: 70 };
const NICKNAME_FIELD: FieldRules = { key: "nickname", label: t("account.recipient.nickname"), type: "text", required: false, maxLength: 35 };
const NAME_ID = "rcp-name";
const NICKNAME_ID = "rcp-nickname";
const fieldId = (key: string) => `rcp-field-${key}`;

type Errors = { name?: string; nickname?: string; details: Record<string, string> };
const NO_ERRORS: Errors = { details: {} };

/** What was submitted from the Details step, with the field definitions it was validated against. */
type Draft = { request: RecipientRequest; fields: RecipientField[] };

const asError = (reason: unknown) => (reason instanceof Error ? reason : new Error(t("error.generic")));

export function AddRecipientFlow() {
  const router = useRouter();
  const params = useSearchParams();
  // Only the send flow can be returned to. Any other value is ignored.
  const returnToSend = params.get("return") === "send";
  const sendHref = (recipientId?: string) => {
    const query = new URLSearchParams();
    if (recipientId) query.set("recipient", recipientId);
    for (const key of ["amount", "source"]) { const value = params.get(key); if (value) query.set(key, value); }
    const text = query.toString();
    return text ? `/send?${text}` : "/send";
  };
  const exitHref = returnToSend ? sendHref() : "/recipients";

  const [step, setStep] = useState<Step>("currency");
  const [direction, setDirection] = useState<StepDirection>("forward");
  const [currency, setCurrency] = useState<string | null>(null);
  // Left out, the backend's first way of receiving money for the currency.
  const [payoutType, setPayoutType] = useState<PayoutType | null>(null);
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Errors>(NO_ERRORS);
  const [draft, setDraft] = useState<Draft | null>(null);
  const nameCheck = useNameCheck();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<Error | null>(null);
  const [created, setCreated] = useState<Recipient | null>(null);
  const heading = useCallback<Heading>((node) => { node?.focus({ preventScroll: true }); }, []);

  // Loaded here, not in the Details step, because the requirements also decide whether there is a Check step.
  const requirementsQuery = useQuery(() => (currency ? api.getRecipientRequirements(currency, payoutType ?? undefined) : Promise.resolve(null)), [currency, payoutType]);
  // useQuery keeps the previous result while it reloads; never use requirements that are being refetched.
  const requirements = requirementsQuery.loading || requirementsQuery.error ? null : requirementsQuery.data ?? null;
  // The backend decides whether the name is checked. Until that is known, the Check step is shown.
  const steps = requirements?.nameCheck === false ? WITHOUT_CHECK : WITH_CHECK;

  // Each step starts at the top of the page; its heading takes focus as it appears.
  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);

  const index = steps.indexOf(step);
  const canGoBack = (step === "details" || step === "check") && !saving;

  /** Moving between steps by hand drops an error from an earlier save attempt. */
  function goTo(next: Step) {
    setSaveError(null);
    setDirection(steps.indexOf(next) < steps.indexOf(step) ? "back" : "forward");
    setStep(next);
  }

  function pickCurrency(code: string) {
    if (code !== currency) { setDetails({}); setErrors(NO_ERRORS); setPayoutType(null); }
    setCurrency(code);
    goTo("details");
  }

  function pickPayoutType(next: PayoutType) {
    if (next === (payoutType ?? requirements?.payoutType)) return;
    setDetails({});
    setErrors(NO_ERRORS);
    setPayoutType(next);
  }

  function runCheck(next: Draft) {
    setSaveError(null);
    void nameCheck.start(next.request);
  }

  function submitDetails({ fields, nameCheck, payoutType: chosen }: RecipientRequirements) {
    if (!currency) return;
    const next: Errors = {
      name: validateFields([NAME_FIELD], { name }).name, nickname: validateFields([NICKNAME_FIELD], { nickname }).nickname, details: validateFields(fields, details),
    };
    const firstInvalid = next.name ? NAME_ID : next.nickname ? NICKNAME_ID : fields.map((field) => field.key).filter((key) => next.details[key]).map(fieldId)[0];
    if (firstInvalid) {
      // Render the errors first so the field is already described by its error when it takes focus.
      flushSync(() => setErrors(next));
      document.getElementById(firstInvalid)?.focus();
      return;
    }
    const submitted: Draft = {
      request: { name: name.trim(), currency, payoutType: chosen, nickname: nickname.trim() || undefined, details: cleanValues(fields, details) }, fields,
    };
    setErrors(NO_ERRORS);
    setDraft(submitted);
    if (nameCheck) {
      goTo("check");
      runCheck(submitted);
    } else {
      // No name check for this currency: save straight from the Details step.
      void save(submitted.request);
    }
  }

  async function save(request: RecipientRequest) {
    setSaving(true);
    setSaveError(null);
    try {
      const recipient = await api.createRecipient(request);
      if (returnToSend) {
        // Stay in the saving state while the send flow loads.
        router.replace(sendHref(recipient.id));
        return;
      }
      setCreated(recipient);
      setDirection("forward");
      setStep("done");
    } catch (reason) {
      setSaveError(asError(reason));
    }
    setSaving(false);
  }

  return (
    <>
      <header className="flow__header">
        <div className="cluster">
          {canGoBack
            ? <button className="icon-btn" aria-label={t("common.back")} onClick={() => goTo(steps[index - 1]!)}><Icon name="back" /></button>
            : <Link href="/remi" className="brand-link"><Logo height={24} className="brand--wide" /><LogoSymbol size={32} className="brand--narrow" /></Link>}
        </div>
        <Stepper current={index} steps={steps.map((item) => t(STEP_LABEL[item]))} />
        <Link href={step === "done" ? "/recipients" : exitHref} className="icon-btn" aria-label={t("common.close")}><Icon name="close" /></Link>
      </header>
      <main className="flow__main">
        {/* Keyed by step so each new step travels in along the brand angle: forward up and to the
            right, back the other way. */}
        <StepTransition stepKey={step} direction={direction} className="step stack stack--lg">
          {step === "currency" && <CurrencyStep heading={heading} onPick={pickCurrency} />}
          {step === "details" && currency && (
            <DetailsStep heading={heading} currency={currency} requirements={requirements} loadError={requirementsQuery.error}
              onRetry={requirementsQuery.reload} saving={saving} saveError={saveError} name={name} nickname={nickname} details={details} errors={errors}
              onName={(value) => { setName(value); setErrors((previous) => ({ ...previous, name: undefined })); }}
              onNickname={(value) => { setNickname(value); setErrors((previous) => ({ ...previous, nickname: undefined })); }}
              onDetail={(key, value) => {
                setDetails((previous) => ({ ...previous, [key]: value }));
                setErrors((previous) => ({ ...previous, details: { ...previous.details, [key]: "" } }));
              }}
              onPayoutType={pickPayoutType} onSubmit={submitDetails} />
          )}
          {step === "check" && draft && (
            <CheckStep heading={heading} draft={draft} check={nameCheck.check} saving={saving} saveError={saveError}
              acknowledged={nameCheck.acknowledged} onAcknowledged={nameCheck.setAcknowledged}
              onEdit={() => goTo("details")} onRetry={() => runCheck(draft)} onSave={(value) => void save({ ...draft.request, name: value })} />
          )}
          {step === "done" && created && (
            <div className="stack stack--lg">
              <div className="center">
                <Avatar name={created.name} size="lg" accent />
                <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("addRecipient.done.title")}</h1>
                <p className="body-large">{t("addRecipient.done.body", { name: created.name })}</p>
                <p>{accountLine(created)}</p>
                <RecipientTags recipient={created} />
              </div>
              <div className="stack">
                <ButtonLink href={`/send?recipient=${encodeURIComponent(created.id)}`} block>{t("addRecipient.done.send", { name: created.name })}</ButtonLink>
                <ButtonLink href="/recipients" variant="neutral" block>{t("addRecipient.done.back")}</ButtonLink>
              </div>
            </div>
          )}
        </StepTransition>
      </main>
    </>
  );
}

/** The currencies money can be sent to, in the backend's corridor order. */
const receivable = () => api.getCorridors().then((corridors) => [...new Set(corridors.map((corridor) => corridor.targetCurrency))]);

function CurrencyStep({ heading, onPick }: { heading: Heading; onPick: (currency: string) => void }) {
  const query = useQuery(receivable, []);
  return (
    <div className="stack stack--lg">
      <h1 className="title-screen text-center" tabIndex={-1} ref={heading}>{t("addRecipient.currency.title")}</h1>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <RowsSkeleton count={4} figure={false} /> :
        query.data.length === 0 ? <EmptyState icon="card" title={t("addRecipient.currency.empty")} /> : (
          <ul className="enter">
            {query.data.map((code) => (
              <li key={code}>
                <button className="list-item" onClick={() => onPick(code)}>
                  <CurrencyMark code={code} />
                  <span className="list-item__body">
                    <span className="list-item__title">{currencyName(code)}</span>
                    <span className="list-item__meta">{code}</span>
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

function DetailsStep(props: {
  heading: Heading; currency: string; requirements: RecipientRequirements | null; loadError: Error | null; onRetry: () => void;
  saving: boolean; saveError: Error | null; name: string; nickname: string; details: Record<string, string>; errors: Errors;
  onName: (value: string) => void; onNickname: (value: string) => void; onDetail: (key: string, value: string) => void;
  onPayoutType: (payoutType: PayoutType) => void; onSubmit: (requirements: RecipientRequirements) => void;
}) {
  const { heading, currency, requirements, loadError, onRetry, saving, saveError, name, nickname, details, errors, onName, onNickname, onDetail, onPayoutType, onSubmit } = props;
  const fields = requirements?.fields;
  const submit = (event: FormEvent) => { event.preventDefault(); if (requirements && !saving) onSubmit(requirements); };
  return (
    <form className="stack stack--lg" noValidate onSubmit={submit}>
      <div className="stack stack--sm text-center">
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("addRecipient.details.title")}</h1>
        <p>{t(requirements?.payoutType === "MOBILE_MONEY" ? "addRecipient.details.leadMobile" : "addRecipient.details.lead", { currency })}</p>
      </div>
      {requirements && requirements.payoutTypes.length > 1 && (
        <SegmentedControl label={t("addRecipient.details.payoutType")} value={requirements.payoutType} onValueChange={onPayoutType}
          options={requirements.payoutTypes.map((value) => ({ value, label: t(`pay.payout.${value}`) }))} />
      )}
      {loadError ? <ErrorState error={loadError} onRetry={onRetry} /> : !requirements || !fields ? <Skeleton count={3} height={72} /> : (
        <>
          <div className="stack stack--md">
            <TextField id={NAME_ID} label={NAME_FIELD.label} help={t("addRecipient.details.nameHelp")} required autoComplete="off"
              value={name} error={errors.name} onValue={onName} />
            <TextField id={NICKNAME_ID} label={NICKNAME_FIELD.label} help={t("account.recipient.nicknameHelp")} maxLength={NICKNAME_FIELD.maxLength}
              value={nickname} error={errors.nickname} onValue={onNickname} />
            {fields.map((field) => (
              <RequirementField key={field.key} id={fieldId(field.key)} field={field} value={details[field.key] ?? ""}
                error={errors.details[field.key] || undefined} onValue={(value) => onDetail(field.key, value)} />
            ))}
          </div>
          {saveError && <ErrorState title={t("addRecipient.save.failed")} error={saveError} />}
          <Button type="submit" block loading={saving}>{t(requirements.nameCheck ? "common.continue" : "addRecipient.details.save")}</Button>
        </>
      )}
    </form>
  );
}

function CheckStep(props: {
  heading: Heading; draft: Draft; check: CheckState; saving: boolean; saveError: Error | null;
  acknowledged: boolean; onAcknowledged: (value: boolean) => void;
  onEdit: () => void; onRetry: () => void; onSave: (name: string) => void;
}) {
  const { heading, draft, check, saving, saveError, acknowledged, onAcknowledged, onEdit, onRetry, onSave } = props;
  const { request, fields } = draft;
  return (
    <div className="stack stack--lg">
      <h1 className="title-screen text-center" tabIndex={-1} ref={heading}>{t("addRecipient.check.title")}</h1>
      <dl className="card rows">
        <SummaryRow label={t("addRecipient.check.summary.name")} value={request.name} />
        {request.nickname && <SummaryRow label={t("account.recipient.nickname")} value={request.nickname} />}
        <SummaryRow label={t("addRecipient.check.summary.currency")} value={request.currency} />
        <SummaryRow label={t("account.recipient.payout")} value={t(`pay.payout.${request.payoutType}`)} />
        {fields.filter((field) => request.details[field.key]).map((field) => (
          <SummaryRow key={field.key} label={field.label} value={displayValue(field, request.details[field.key]!)} />
        ))}
      </dl>
      <NameCheckOutcome name={request.name} check={check} saving={saving} acknowledged={acknowledged} onAcknowledged={onAcknowledged}
        onEdit={onEdit} onRetry={onRetry} onSave={onSave} />
      {saveError && <ErrorState title={t("addRecipient.save.failed")} error={saveError} />}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="row">
      <dt>{label}</dt>
      <dd className="row__value">{value}</dd>
    </div>
  );
}
