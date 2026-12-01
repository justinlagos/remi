"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FormError, TextField, focusFirstInvalid, type FormFailure } from "@/components/form";
import { Button, ButtonLink } from "@/components/ui";
import { api, apiMode, mockDemo, type AuthChallenge, type ChallengeMethod } from "@/lib/api";
import { authFailure, authLock, isExpiredChallenge, type AuthLock } from "@/lib/auth-errors";
import { t, type MessageKey } from "@/messages/en";
import { LockedNotice, useAuthFlow, useNextSuffix } from "../../auth-shell";

export function VerifyForm() {
  const { challenge } = useAuthFlow();
  const suffix = useNextSuffix();
  // No challenge in memory: the page was reloaded, opened directly, or the attempt expired.
  // Keyed by the challenge, so a sign-up's phone code starts on a fresh form with its heading focused.
  return challenge ? <CodeForm key={challenge.challengeId} challenge={challenge} loginHref={`/login${suffix}`} /> : <Expired loginHref={`/login${suffix}`} />;
}

function Expired({ loginHref }: { loginHref: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <div className="stack stack--lg">
      <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("auth.verify.expiredTitle")}</h1>
      <p className="body-large">{t("auth.verify.expiredBody")}</p>
      <ButtonLink href={loginHref} block>{t("auth.verify.backToLogin")}</ButtonLink>
    </div>
  );
}

function CodeForm({ challenge, loginHref }: { challenge: AuthChallenge; loginHref: string }) {
  const suffix = useNextSuffix();
  const { proceed, clearChallenge, replaceChallenge, signUp } = useAuthFlow();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<FormFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState<"same" | "other" | null>(null);
  const [notice, setNotice] = useState("");
  const [lock, setLock] = useState<AuthLock | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const otherMethod: ChallengeMethod = challenge.method === "SMS" ? "EMAIL" : "SMS";

  // A new step: move focus to its heading, as the send flow does.
  useEffect(() => { heading.current?.focus(); }, []);

  /** Shared handling for a failed submit or resend. */
  function failed(reason: unknown, step: "challenge" | "resend") {
    if (isExpiredChallenge(reason)) { clearChallenge(); return; }
    setLock(authLock(reason));
    setFailure(authFailure(reason, step));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = code ? undefined : t("auth.error.codeRequired");
    setError(found);
    setFailure(null);
    setNotice("");
    if (focusFirstInvalid([["verify-code", found]])) return;
    setSubmitting(true);
    try {
      proceed(await api.completeChallenge({ challengeId: challenge.challengeId, code }), `/login/verify${suffix}`);
    } catch (reason) {
      failed(reason, "challenge");
      setSubmitting(false);
    }
  }

  async function resend(method?: ChallengeMethod) {
    setResending(method ? "other" : "same");
    setFailure(null);
    setError(undefined);
    setNotice(t("auth.verify.resending"));
    try {
      const next = await api.resendChallenge({ challengeId: challenge.challengeId, method });
      replaceChallenge(next);
      setCode("");
      setNotice(t(`auth.verify.resent${next.method}` as MessageKey, { destination: next.destinationHint }));
    } catch (reason) {
      setNotice("");
      failed(reason, "resend");
    } finally {
      setResending(null);
    }
  }

  if (lock) return <LockedNotice lock={lock} action={<ButtonLink href={loginHref} block>{t("auth.locked.backToLogin")}</ButtonLink>} />;

  return (
    <div className="stack stack--lg">
      <div className="stack">
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("auth.verify.title")}</h1>
        <p className="body-large">{t(`auth.verify.sent${challenge.method}` as MessageKey, { destination: challenge.destinationHint })}</p>
      </div>
      {apiMode === "mock" && <p className="demo-note">{t("auth.demo.code")} <strong>{mockDemo.code}</strong></p>}
      <form className="form" noValidate onSubmit={submit}>
        <FormError failure={failure} />
        {/* Paste and autofill must work (WCAG 2.2 SC 3.3.8): no paste blocking and no maxLength,
            so a pasted message such as "Your code is 123 456" is cut down to its digits. */}
        <TextField id="verify-code" label={t("auth.verify.code")} name="code" inputClassName="input--code"
          type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" required
          value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 10))} error={error} />
        <Button type="submit" block loading={submitting}>{t(submitting ? "auth.verify.submitting" : signUp ? "auth.verify.submitNext" : "auth.verify.submit")}</Button>
      </form>
      <section className="stack">
        <h2 className="title-body">{t("auth.verify.noCode")}</h2>
        <div className="cluster">
          <Button variant="neutral" size="sm" loading={resending === "same"} disabled={resending === "other"} onClick={() => resend()}>{t("auth.verify.resend")}</Button>
          <Button variant="neutral" size="sm" loading={resending === "other"} disabled={resending === "same"} onClick={() => resend(otherMethod)}>{t(`auth.verify.use${otherMethod}` as MessageKey)}</Button>
        </div>
        <p role="status">{notice}</p>
      </section>
      <p className="body-large"><Link className="text-link" href={loginHref}>{t("auth.verify.restart")}</Link></p>
    </div>
  );
}
