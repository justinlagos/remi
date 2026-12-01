"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { PinPad, pinAnnouncement, pinKey } from "@/components/pay/pin-pad";
import { Button, ErrorMark, ErrorState, Skeleton, SuccessMark } from "@/components/ui";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { pinOutcome } from "./steps";
import { asError, useFinishStep, useHeadingFocus } from "./use-onboarding";

/**
 * Set the transaction PIN: 4 to 6 digits on the shared PIN pad, entered twice. Digits come from
 * the pad's keys or the keyboard; only how many are entered is announced, never the digits.
 * A PIN already set is shown as done, with a way to choose a new one.
 */
export function PinSetup() {
  const security = useQuery(() => api.getSecurity(), []);
  const [changing, setChanging] = useState(false);
  const heading = useHeadingFocus();
  if (!security.data) {
    return (
      <div className="stack stack--lg">
        <div className="onb-intro"><h1 className="title-screen" tabIndex={-1} ref={heading}>{t("onboarding.pin.title")}</h1></div>
        {security.error
          ? <ErrorState error={security.error} onRetry={security.reload} />
          : <Skeleton height={64} count={4} label={t("onboarding.pin.loading")} />}
      </div>
    );
  }
  if (security.data.pinSet && !changing) return <PinDone onChange={() => setChanging(true)} />;
  return <PinEntry changing={security.data.pinSet} />;
}

function PinDone({ onChange }: { onChange: () => void }) {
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
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("onboarding.pin.doneTitle")}</h1>
        <p className="onb-lead">{t("onboarding.pin.doneBody")}</p>
      </div>
      {failure && <ErrorState title={t("onboarding.next.failed")} error={failure} />}
      <div className="onb-actions">
        <Button block loading={leaving} onClick={() => void next()}>{t("common.continue")}</Button>
        <Button variant="neutral" block disabled={leaving} onClick={onChange}>{t("onboarding.pin.change")}</Button>
      </div>
    </div>
  );
}

type Stage = "create" | "confirm";

function PinEntry({ changing }: { changing: boolean }) {
  const [stage, setStage] = useState<Stage>("create");
  const [first, setFirst] = useState("");
  const [pin, setPin] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ title: string; error: Error } | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const heading = useHeadingFocus();
  const finish = useFinishStep();
  const errorId = useId();

  const setValue = (value: string) => {
    setPin(value);
    setAnnouncement(pinAnnouncement(value.length));
    if (error) setError(null);
  };

  function restart(message: string | null) {
    setFirst("");
    setPin("");
    setAnnouncement("");
    setStage("create");
    setError(message);
  }

  async function moveOn() {
    setSubmitting(true);
    setFailure(null);
    try {
      await finish();
    } catch (reason) {
      setFailure({ title: t("onboarding.next.failed"), error: asError(reason) });
      setSubmitting(false);
    }
  }

  async function next() {
    if (submitting) return;
    if (saved) { await moveOn(); return; }
    const outcome = pinOutcome(stage, pin, first);
    if (outcome === "short") { setError(t("onboarding.pin.short")); return; }
    if (outcome === "confirm") {
      setFirst(pin);
      setPin("");
      setAnnouncement("");
      setError(null);
      setStage("confirm");
      return;
    }
    if (outcome === "mismatch") { restart(t("onboarding.pin.mismatch")); return; }
    setSubmitting(true);
    setFailure(null);
    try {
      await api.setPin(pin);
    } catch (reason) {
      setFailure({ title: t("onboarding.pin.failed"), error: asError(reason) });
      setSubmitting(false);
      return;
    }
    setSaved(true);
    await moveOn();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (submitting || saved || event.altKey || event.ctrlKey || event.metaKey) return;
    const value = pinKey(pin, event.key);
    if (value !== null) { event.preventDefault(); setValue(value); return; }
    // Enter anywhere but on a button or link moves on; on a button it presses that button.
    if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLAnchorElement)) {
      event.preventDefault();
      void next();
    }
  }

  const title = stage === "confirm" ? t("onboarding.pin.confirmTitle") : t(changing ? "onboarding.pin.changeTitle" : "onboarding.pin.title");
  return (
    <div className="stack stack--lg onb-pin" onKeyDown={onKeyDown}>
      <div className="onb-intro">
        <h1 key={stage} className="title-screen" tabIndex={-1} ref={heading}>{title}</h1>
        <p className="onb-lead">{stage === "confirm" ? t("onboarding.pin.confirmLead") : t("onboarding.pin.lead")}</p>
      </div>
      <PinPad value={pin} onValue={setValue} disabled={submitting || saved} announcement={announcement} describedBy={error ? errorId : undefined} />
      {error && (
        <p id={errorId} className="field__error onb-pin__error" role="alert">
          <ErrorMark /><span><span className="sr-only">{t("field.errorPrefix")} </span>{error}</span>
        </p>
      )}
      {failure && <ErrorState title={failure.title} error={failure.error} />}
      <div className="onb-actions">
        <Button block loading={submitting} onClick={() => void next()}>
          {stage === "create" ? t("onboarding.pin.next") : t(submitting ? "onboarding.pin.submitting" : saved ? "common.continue" : "onboarding.pin.submit")}
        </Button>
        {stage === "confirm" && !saved && (
          <Button variant="neutral" block disabled={submitting} onClick={() => restart(null)}>{t("onboarding.pin.startAgain")}</Button>
        )}
      </div>
    </div>
  );
}
