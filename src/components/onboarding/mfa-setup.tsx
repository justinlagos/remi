"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { CheckboxField, TextField } from "@/components/form";
import { Button, ErrorState, Icon, Skeleton, SuccessMark } from "@/components/ui";
import { api, ApiError, type MfaEnrolment, type SecuritySettings } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { useLockNavigation } from "./frame";
import { QrCode } from "./qr-code";
import { digitsOnly, groupSecret, recoveryCodesText } from "./steps";
import { asError, copyText, useFinishStep, useHeadingFocus } from "./use-onboarding";

type Loaded = { security: SecuritySettings; enrolment: MfaEnrolment | null };

/**
 * Authenticator app set-up: the QR code and the key to type in, the 6-digit code, then the 8
 * recovery codes, shown once, with copy, download and a check that they were saved. "Set up later"
 * marks the step done and says which payments will need the app.
 */
export function MfaSetup() {
  const load = useQuery<Loaded>(async () => {
    const security = await api.getSecurity();
    return { security, enrolment: security.mfa.enabled ? null : await api.startMfaEnrolment() };
  }, []);
  const [codes, setCodes] = useState<string[] | null>(null);
  const heading = useHeadingFocus();
  // The codes are shown only once: no way back from the header while they are on screen.
  useLockNavigation(codes !== null);

  if (codes) return <RecoveryCodes codes={codes} />;
  if (!load.data) {
    return (
      <div className="stack stack--lg">
        <div className="onb-intro"><h1 className="title-screen" tabIndex={-1} ref={heading}>{t("onboarding.mfa.title")}</h1></div>
        {load.error
          ? <ErrorState title={t("onboarding.mfa.loadFailed")} error={load.error} onRetry={load.reload} />
          : <Skeleton height={96} count={3} label={t("onboarding.mfa.loading")} />}
      </div>
    );
  }
  const threshold = formatMoney(load.data.security.mfaThreshold);
  if (!load.data.enrolment) return <MfaEnabled threshold={threshold} />;
  return <Enrol enrolment={load.data.enrolment} threshold={threshold} onEnabled={setCodes} onRestart={load.reload} />;
}

function Enrol({ enrolment, threshold, onEnabled, onRestart }: {
  enrolment: MfaEnrolment; threshold: string; onEnabled: (codes: string[]) => void; onRestart: () => void;
}) {
  const heading = useHeadingFocus();
  const finish = useFinishStep();
  const codeInput = useRef<HTMLInputElement>(null);
  const laterId = useId();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<{ title: string; error: Error } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const found = !code ? t("onboarding.mfa.codeRequired") : code.length !== 6 ? t("onboarding.mfa.codeShort") : undefined;
    setError(found);
    setFailure(null);
    if (found) { codeInput.current?.focus(); return; }
    setSubmitting(true);
    try {
      onEnabled((await api.confirmMfaEnrolment(code)).recoveryCodes);
    } catch (reason) {
      setSubmitting(false);
      if (reason instanceof ApiError && reason.status === 422) { setError(t("onboarding.mfa.codeWrong")); codeInput.current?.focus(); return; }
      // The set-up was not started or has run out: start it again with a new key.
      if (reason instanceof ApiError && reason.status === 409) { onRestart(); return; }
      setFailure({ title: t("onboarding.mfa.failed"), error: asError(reason) });
    }
  }

  async function later() {
    setSkipping(true);
    setFailure(null);
    try {
      await finish(await api.completeOnboardingStep("ENABLE_MFA"));
    } catch (reason) {
      setFailure({ title: t("onboarding.next.failed"), error: asError(reason) });
      setSkipping(false);
    }
  }

  async function copyKey() {
    setCopyStatus("");
    setCopyStatus(await copyText(enrolment.secret) ? t("onboarding.mfa.copied") : t("onboarding.mfa.copyFailed"));
  }

  return (
    <div className="stack stack--lg">
      <div className="onb-intro">
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("onboarding.mfa.title")}</h1>
        <p className="onb-lead">{t("onboarding.mfa.lead", { threshold })}</p>
      </div>
      <ol className="onb-numbered">
        <li className="onb-panel onb-qr-panel">
          <h2 className="onb-section-title">{t("onboarding.mfa.scanTitle")}</h2>
          <QrCode value={enrolment.otpauthUri} label={t("onboarding.mfa.qrLabel")} />
        </li>
        <li className="onb-panel">
          <h2 className="onb-section-title">{t("onboarding.mfa.keyTitle")}</h2>
          <p className="onb-key">
            <span className="sr-only">{t("onboarding.mfa.keyLabel")}: </span>{groupSecret(enrolment.secret)}
          </p>
          <div className="cluster">
            <Button variant="neutral" size="sm" onClick={() => void copyKey()}><Icon name="copy" />{t("onboarding.mfa.copyKey")}</Button>
            <p className="onb-status" role="status">{copyStatus}</p>
          </div>
        </li>
        <li className="onb-panel">
          <h2 className="onb-section-title">{t("onboarding.mfa.codeTitle")}</h2>
          <form className="form" noValidate onSubmit={submit}>
            <TextField ref={codeInput} id="mfa-code" label={t("onboarding.mfa.codeLabel")} help={t("onboarding.mfa.codeHelp")} required
              inputClassName="input--code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" value={code} error={error}
              onValue={(value) => { setCode(digitsOnly(value, 6)); if (error) setError(undefined); }} />
            <Button type="submit" block loading={submitting} disabled={skipping}>{t(submitting ? "onboarding.mfa.submitting" : "onboarding.mfa.submit")}</Button>
          </form>
        </li>
      </ol>
      {failure && <ErrorState title={failure.title} error={failure.error} />}
      <div className="onb-later">
        <Button variant="neutral" block loading={skipping} disabled={submitting} aria-describedby={laterId} onClick={() => void later()}>{t("onboarding.mfa.later")}</Button>
        <p id={laterId} className="onb-note">{t("onboarding.mfa.laterBody", { threshold })}</p>
      </div>
    </div>
  );
}

function MfaEnabled({ threshold }: { threshold: string }) {
  const heading = useHeadingFocus();
  const finish = useFinishStep();
  const [leaving, setLeaving] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  async function next() {
    setLeaving(true);
    setFailure(null);
    try { await finish(); } catch (reason) { setFailure(asError(reason)); setLeaving(false); }
  }
  return (
    <div className="stack stack--lg">
      <div className="onb-done">
        <SuccessMark />
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("onboarding.mfa.enabledTitle")}</h1>
        <p className="onb-lead">{t("onboarding.mfa.enabledBody", { threshold })}</p>
      </div>
      {failure && <ErrorState title={t("onboarding.next.failed")} error={failure} />}
      <Button block loading={leaving} onClick={() => void next()}>{t("common.continue")}</Button>
    </div>
  );
}

function RecoveryCodes({ codes }: { codes: string[] }) {
  const heading = useHeadingFocus();
  const finish = useFinishStep();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);

  async function copy() {
    setStatus("");
    setStatus(await copyText(codes.join("\n")) ? t("onboarding.recovery.copied") : t("onboarding.recovery.copyFailed"));
  }

  function download() {
    const text = recoveryCodesText(codes, t("onboarding.recovery.fileTitle"), t("onboarding.recovery.fileNote"));
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = t("onboarding.recovery.fileName");
    document.body.append(link);
    link.click();
    link.remove();
    // The file is handed to the browser; the copy in memory is let go straight after.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(t("onboarding.recovery.downloaded"));
  }

  async function next() {
    if (!saved) {
      setError(t("onboarding.recovery.confirmRequired"));
      document.getElementById("recovery-saved")?.focus();
      return;
    }
    setLeaving(true);
    setFailure(null);
    try { await finish(); } catch (reason) { setFailure(asError(reason)); setLeaving(false); }
  }

  return (
    <div className="stack stack--lg">
      <div className="onb-intro">
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("onboarding.recovery.title")}</h1>
        <p className="onb-lead">{t("onboarding.recovery.lead")}</p>
      </div>
      <div className="onb-panel">
        <ol className="onb-codes" aria-label={t("onboarding.recovery.listLabel")}>
          {codes.map((value) => <li key={value} className="onb-codes__code">{value}</li>)}
        </ol>
        <p className="onb-note">{t("onboarding.recovery.where")}</p>
        <div className="cluster">
          <Button variant="neutral" size="sm" onClick={() => void copy()}><Icon name="copy" />{t("onboarding.recovery.copy")}</Button>
          <Button variant="neutral" size="sm" onClick={download}><DownloadMark />{t("onboarding.recovery.download")}</Button>
          <p className="onb-status" role="status">{status}</p>
        </div>
      </div>
      <CheckboxField id="recovery-saved" required checked={saved} error={error} label={t("onboarding.recovery.confirm")}
        onChecked={(checked) => { setSaved(checked); if (checked) setError(undefined); }} />
      {failure && <ErrorState title={t("onboarding.next.failed")} error={failure} />}
      <Button block loading={leaving} onClick={() => void next()}>{t("common.continue")}</Button>
    </div>
  );
}

function DownloadMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
