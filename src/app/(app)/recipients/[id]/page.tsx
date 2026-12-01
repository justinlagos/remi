"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent, type ReactNode, type RefCallback } from "react";
import { flushSync } from "react-dom";
import { AccountIcon, ConfirmDialog, NameCheckOutcome, RecipientTags, VerifiedMark, accountLine, payoutLabel, useNameCheck } from "@/components/account";
import { TextField } from "@/components/form";
import { PageHeader } from "@/components/page";
import { SegmentedControl } from "@/components/primitives/segmented-control";
import { useToast } from "@/components/primitives/toast";
import { RequirementField } from "@/components/requirement-field";
import { Avatar, Button, ButtonLink, ErrorState, Icon, Skeleton } from "@/components/ui";
import { api, type PayoutType, type Recipient, type RecipientField, type RecipientRequest } from "@/lib/api";
import { cleanValues, displayValue, validateFields, type FieldRules } from "@/lib/field-validation";
import { currencyName } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

type Mode = "view" | "edit" | "check";
type Heading = RefCallback<HTMLHeadingElement>;
type Errors = { name?: string; nickname?: string; details: Record<string, string> };
const NO_ERRORS: Errors = { details: {} };

const NAME_FIELD: FieldRules = { key: "name", label: t("addRecipient.details.name"), type: "text", required: true, maxLength: 70 };
const NICKNAME_FIELD: FieldRules = { key: "nickname", label: t("account.recipient.nickname"), type: "text", required: false, maxLength: 35 };
const NAME_ID = "rcp-edit-name";
const NICKNAME_ID = "rcp-edit-nickname";
const fieldId = (key: string) => `rcp-edit-${key}`;

const asError = (reason: unknown) => (reason instanceof Error ? reason : new Error(t("error.generic")));

/**
 * One recipient: what is saved for them, Send money, Edit and Delete. Editing uses the fields the
 * backend asks for in their currency and payout type (`GET /recipient-requirements`) and, where
 * those say so, checks the account name before saving (decision 10). The backend shows account
 * numbers only in part, so the full number is asked for again to save a change.
 */
export default function RecipientPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery(() => api.getRecipient(id), [id]);
  const [saved, setSaved] = useState<Recipient | null>(null);
  const [mode, setMode] = useState<Mode>("view");
  // Bumped when an edit ends (saved or cancelled): the title is drawn again and takes focus, so the
  // screen is read from the top instead of focus being lost with the form.
  const [returned, setReturned] = useState(0);
  const recipient = saved?.id === id ? saved : query.data;
  const title = useCallback<Heading>((node) => { node?.focus({ preventScroll: true }); }, []);
  const backToView = () => { setMode("view"); setReturned((value) => value + 1); };

  return (
    <div className="stack stack--lg">
      <PageHeader key={returned} back="/recipients" title={recipient?.name ?? t("account.recipient.title")}
        titleRef={returned ? title : undefined}
        actions={recipient && mode === "view"
          ? <ButtonLink href={`/send?recipient=${encodeURIComponent(recipient.id)}`}><Icon name="out" />{t("account.recipient.sendMoney")}</ButtonLink>
          : undefined} />
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !recipient ? <Skeleton height={360} /> : mode === "view" ? (
        <RecipientView recipient={recipient} onEdit={() => setMode("edit")} />
      ) : (
        <RecipientEditor recipient={recipient} mode={mode} onMode={setMode} onCancel={backToView}
          onSaved={(next) => { setSaved(next); backToView(); }} />
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="row"><dt>{label}</dt><dd className="row__value">{children}</dd></div>;
}

function RecipientView({ recipient, onEdit }: { recipient: Recipient; onEdit: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const mobile = recipient.payoutType === "MOBILE_MONEY";

  async function remove() {
    setDeleting(true);
    setFailure(null);
    try {
      await api.deleteRecipient(recipient.id);
      toast({ title: t("account.recipient.deleted", { name: recipient.name }) });
      router.replace("/recipients");
    } catch (reason) {
      setFailure(asError(reason));
      setDeleting(false);
    }
  }

  return (
    <article className="card acct-recipient-card enter" aria-labelledby="rcp-summary">
      <div className="acct-recipient-card__hero">
        <Avatar name={recipient.name} size="lg" accent />
        <div className="acct-recipient-card__who">
          <h2 id="rcp-summary" className="acct-section-title">{accountLine(recipient)}</h2>
          <RecipientTags recipient={recipient} />
        </div>
      </div>
      <dl className="rows">
        {recipient.nickname && <Row label={t("account.recipient.nickname")}>{recipient.nickname}</Row>}
        <Row label={t("account.recipient.currency")}>{currencyName(recipient.currency)} ({recipient.currency})</Row>
        <Row label={t("account.recipient.payout")}>{payoutLabel(recipient)}</Row>
        <Row label={t(mobile ? "account.recipient.network" : "account.recipient.bank")}>{recipient.bankName}</Row>
        <Row label={t(mobile ? "account.recipient.phone" : "account.recipient.account")}>{t("account.recipient.ending", { ending: recipient.accountEnding })}</Row>
        <Row label={t("account.recipient.nameCheck")}>
          {recipient.verifiedName ? <VerifiedMark /> : t("account.recipient.nameCheck.no")}
        </Row>
      </dl>
      <div className="acct-actions">
        <Button variant="secondary" onClick={onEdit}><AccountIcon name="edit" />{t("account.recipient.edit")}</Button>
        <ConfirmDialog open={confirming} onOpenChange={setConfirming}
          trigger={<Button variant="negative-soft">{t("account.recipient.delete")}</Button>}
          title={t("account.recipient.deleteTitle", { name: recipient.name })} body={t("account.recipient.deleteBody")}
          confirmLabel={t("account.recipient.deleteConfirm")} keepLabel={t("account.recipient.deleteKeep")}
          busy={deleting} error={failure} errorTitle={t("account.recipient.deleteFailed")} onConfirm={() => void remove()} />
      </div>
    </article>
  );
}

/** The saved bank or network as an option of a select field, when the payout type is unchanged. */
function savedOption(field: RecipientField, recipient: Recipient): string {
  return field.options?.find((option) => option.label === recipient.bankName)?.value ?? "";
}

function RecipientEditor({ recipient, mode, onMode, onCancel, onSaved }: {
  recipient: Recipient; mode: "edit" | "check"; onMode: (mode: Mode) => void; onCancel: () => void; onSaved: (recipient: Recipient) => void;
}) {
  const { toast } = useToast();
  const [payoutType, setPayoutType] = useState<PayoutType>(recipient.payoutType);
  const [name, setName] = useState(recipient.name);
  const [nickname, setNickname] = useState(recipient.nickname ?? "");
  // Only what the user has typed or chosen; select fields start on the saved bank or network.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Errors>(NO_ERRORS);
  const [draft, setDraft] = useState<{ request: RecipientRequest; fields: RecipientField[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<Error | null>(null);
  const nameCheck = useNameCheck();
  const heading = useCallback<Heading>((node) => { node?.focus({ preventScroll: true }); }, []);

  const requirementsQuery = useQuery(() => api.getRecipientRequirements(recipient.currency, payoutType), [recipient.currency, payoutType]);
  // Never use requirements that are being fetched again for another payout type.
  const requirements = requirementsQuery.loading || requirementsQuery.error ? null : requirementsQuery.data ?? null;
  const sameType = payoutType === recipient.payoutType;
  const valueOf = (field: RecipientField) => typed[field.key] ?? (field.type === "select" && sameType ? savedOption(field, recipient) : "");

  function pickPayoutType(next: PayoutType) {
    if (next === payoutType) return;
    setTyped({});
    setErrors(NO_ERRORS);
    setPayoutType(next);
  }

  async function save(request: RecipientRequest) {
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await api.updateRecipient(recipient.id, request);
      toast({ title: t("account.recipient.saved") });
      onSaved(updated);
    } catch (reason) {
      setSaveError(asError(reason));
      setSaving(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!requirements || saving) return;
    const { fields } = requirements;
    const values = Object.fromEntries(fields.map((field) => [field.key, valueOf(field)]));
    const next: Errors = {
      name: validateFields([NAME_FIELD], { name }).name,
      nickname: validateFields([NICKNAME_FIELD], { nickname }).nickname,
      details: validateFields(fields, values),
    };
    const firstInvalid = next.name ? NAME_ID : next.nickname ? NICKNAME_ID : fields.map((field) => field.key).filter((key) => next.details[key]).map(fieldId)[0];
    if (firstInvalid) {
      // Render the errors first so the field is already described by its error when it takes focus.
      flushSync(() => setErrors(next));
      document.getElementById(firstInvalid)?.focus();
      return;
    }
    setErrors(NO_ERRORS);
    const request: RecipientRequest = {
      name: name.trim(), currency: recipient.currency, payoutType, nickname: nickname.trim(), details: cleanValues(fields, values),
    };
    setDraft({ request, fields });
    if (requirements.nameCheck) {
      setSaveError(null);
      onMode("check");
      void nameCheck.start(request);
    } else {
      void save(request);
    }
  }

  if (mode === "check" && draft) {
    const { request, fields } = draft;
    return (
      <section className="card acct-edit stack stack--lg" aria-labelledby="rcp-check">
        <h2 id="rcp-check" className="acct-section-title" tabIndex={-1} ref={heading}>{t("account.edit.checkTitle")}</h2>
        <dl className="rows">
          <Row label={t("addRecipient.check.summary.name")}>{request.name}</Row>
          {request.nickname && <Row label={t("account.recipient.nickname")}>{request.nickname}</Row>}
          <Row label={t("account.recipient.payout")}>{t(`pay.payout.${request.payoutType}`)}</Row>
          {fields.filter((field) => request.details[field.key]).map((field) => (
            <Row key={field.key} label={field.label}>{displayValue(field, request.details[field.key]!)}</Row>
          ))}
        </dl>
        <NameCheckOutcome name={request.name} check={nameCheck.check} saving={saving} saveLabel={t("account.edit.save")}
          acknowledged={nameCheck.acknowledged} onAcknowledged={nameCheck.setAcknowledged}
          onEdit={() => { setSaveError(null); onMode("edit"); }} onRetry={() => void nameCheck.start(request)}
          onSave={(value) => { setName(value); void save({ ...request, name: value }); }} />
        {saveError && <ErrorState title={t("account.edit.failed")} error={saveError} />}
      </section>
    );
  }

  return (
    <form className="card acct-edit stack stack--lg" noValidate onSubmit={submit} aria-labelledby="rcp-edit">
      <h2 id="rcp-edit" className="acct-section-title" tabIndex={-1} ref={heading}>{t("account.edit.title")}</h2>
      {requirements && requirements.payoutTypes.length > 1 && (
        <SegmentedControl label={t("addRecipient.details.payoutType")} value={payoutType} onValueChange={pickPayoutType}
          options={requirements.payoutTypes.map((value) => ({ value, label: t(`pay.payout.${value}`) }))} />
      )}
      <div className="stack stack--md">
        <TextField id={NAME_ID} label={NAME_FIELD.label} help={t("addRecipient.details.nameHelp")} required autoComplete="off"
          value={name} error={errors.name} onValue={(value) => { setName(value); setErrors((previous) => ({ ...previous, name: undefined })); }} />
        <TextField id={NICKNAME_ID} label={NICKNAME_FIELD.label} help={t("account.recipient.nicknameHelp")} maxLength={NICKNAME_FIELD.maxLength}
          value={nickname} error={errors.nickname} onValue={(value) => { setNickname(value); setErrors((previous) => ({ ...previous, nickname: undefined })); }} />
        {requirementsQuery.error ? <ErrorState error={requirementsQuery.error} onRetry={requirementsQuery.reload} /> : !requirements ? <Skeleton count={2} height={72} /> : (
          <>
            {sameType && <p className="acct-edit__note">{t("account.edit.reenter", { ending: recipient.accountEnding })}</p>}
            {requirements.fields.map((field) => (
              <RequirementField key={field.key} id={fieldId(field.key)} field={field} value={valueOf(field)}
                error={errors.details[field.key] || undefined}
                onValue={(value) => {
                  setTyped((previous) => ({ ...previous, [field.key]: value }));
                  setErrors((previous) => ({ ...previous, details: { ...previous.details, [field.key]: "" } }));
                }} />
            ))}
          </>
        )}
      </div>
      {saveError && <ErrorState title={t("account.edit.failed")} error={saveError} />}
      <div className="acct-actions">
        <Button type="submit" loading={saving} disabled={!requirements}>{t(requirements?.nameCheck ? "common.continue" : "account.edit.save")}</Button>
        <Button variant="neutral" disabled={saving} onClick={onCancel}>{t("account.edit.cancel")}</Button>
      </div>
    </form>
  );
}
