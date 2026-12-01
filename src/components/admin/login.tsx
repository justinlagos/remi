"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FormError, PasswordField, TextField, focusFirstInvalid, type FormFailure } from "@/components/form";
import { Logo } from "@/components/logo";
import { SimulatedBadge } from "@/components/pay/simulated-badge";
import { Button, Skeleton } from "@/components/ui";
import { adminApi, adminMockDemo, apiMode } from "@/lib/api";
import { ApiError, AuthApiError } from "@/lib/api/types";
import { isEmail } from "@/lib/auth-errors";
import { t } from "@/messages/en";
import { adminNextPath, useAdminSession } from "./session";

type Step = { kind: "password" } | { kind: "code"; challengeId: string };

/** Plain words for a failed sign-in step, read by status so the mock and a real backend read the same. */
function failureFor(reason: unknown, step: Step["kind"]): FormFailure {
  const status = reason instanceof ApiError ? reason.status : undefined;
  const left = reason instanceof AuthApiError ? reason.info.attemptsRemaining : undefined;
  const detail = left === undefined ? undefined : left === 1 ? t("admin.login.error.attemptLeft") : t("admin.login.error.attemptsLeft", { count: left });
  if (status === 423) return { message: t("admin.login.error.locked") };
  if (status === 429) return { message: t("admin.login.error.tooMany") };
  if (status === 401 || status === 422) return { message: t(step === "password" ? "admin.login.error.credentials" : "admin.login.error.code"), detail };
  if (step === "code" && (status === 404 || status === 410)) return { message: t("admin.login.error.expired") };
  if (status === undefined && reason instanceof ApiError) return { message: reason.message };
  return { message: t("admin.login.error.generic") };
}

/**
 * Admin sign-in: email and password, then always the authenticator code. The challenge is kept
 * in memory only, so it never reaches the URL; a reload starts again from the password.
 */
export function AdminLogin() {
  const { state, signedIn } = useAdminSession();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const isSignedIn = state.status === "authenticated";

  useEffect(() => {
    if (isSignedIn) router.replace(adminNextPath(next));
  }, [isSignedIn, next, router]);

  return (
    <div className="admin-auth">
      <div className="admin-auth__panel">
        <div className="admin-auth__brand">
          <Logo height={28} />
          <span className="admin-tag">{t("admin.shell.tag")}</span>
          <SimulatedBadge />
        </div>
        <main className="admin-auth__main">
          {state.status === "loading" || isSignedIn
            ? <Skeleton height={48} count={3} label={t("admin.session.checking")} />
            : <LoginSteps onSignedIn={signedIn} />}
        </main>
      </div>
    </div>
  );
}

function LoginSteps({ onSignedIn }: { onSignedIn: ReturnType<typeof useAdminSession>["signedIn"] }) {
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; code?: string }>({});
  const [failure, setFailure] = useState<FormFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Each step's heading takes focus once the person has moved between steps.
  useEffect(() => { if (moved.current) heading.current?.focus(); }, [step]);

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    const found = {
      email: !address ? t("admin.login.error.emailRequired") : !isEmail(address) ? t("auth.error.emailInvalid") : undefined,
      password: !password ? t("admin.login.error.passwordRequired") : undefined,
    };
    setErrors(found);
    setFailure(null);
    if (focusFirstInvalid([["admin-email", found.email], ["admin-password", found.password]])) return;
    setSubmitting(true);
    try {
      const challenge = await adminApi.adminLogin({ email: address, password });
      moved.current = true;
      setCode("");
      setStep({ kind: "code", challengeId: challenge.challengeId });
    } catch (reason) {
      setFailure(failureFor(reason, "password"));
    } finally {
      setSubmitting(false);
    }
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    if (step.kind !== "code") return;
    const value = code.trim();
    const found = { code: value ? undefined : t("admin.login.error.codeRequired") };
    setErrors(found);
    setFailure(null);
    if (focusFirstInvalid([["admin-code", found.code]])) return;
    setSubmitting(true);
    try {
      // On success the gate's state changes and this screen is replaced.
      onSignedIn(await adminApi.completeAdminLogin({ challengeId: step.challengeId, code: value }));
    } catch (reason) {
      const status = reason instanceof ApiError ? reason.status : undefined;
      if (status === 404 || status === 410) startAgain(failureFor(reason, "code"));
      else { setFailure(failureFor(reason, "code")); setCode(""); }
      setSubmitting(false);
    }
  }

  function startAgain(withFailure: FormFailure | null = null) {
    moved.current = true;
    setErrors({});
    setPassword("");
    setFailure(withFailure);
    setStep({ kind: "password" });
  }

  if (step.kind === "code") {
    return (
      <div className="stack stack--lg">
        <div className="stack stack--sm">
          <h1 className="title-screen" ref={heading} tabIndex={-1}>{t("admin.login.codeTitle")}</h1>
          <p className="text-secondary">{t("admin.login.codeLead")}</p>
        </div>
        <form className="form" noValidate onSubmit={submitCode}>
          <FormError failure={failure} />
          <TextField id="admin-code" label={t("admin.login.code")} name="code" inputMode="numeric" autoComplete="one-time-code"
            inputClassName="input--code" maxLength={6} required value={code} onValue={setCode} error={errors.code} />
          <Button type="submit" block loading={submitting}>{t(submitting ? "admin.login.submitting" : "admin.login.submit")}</Button>
          <Button variant="neutral" block onClick={() => startAgain()}>{t("admin.login.startAgain")}</Button>
        </form>
      </div>
    );
  }

  return (
    <div className="stack stack--lg">
      <div className="stack stack--sm">
        <h1 className="title-screen" ref={heading} tabIndex={-1}>{t("admin.login.title")}</h1>
        <p className="text-secondary">{t("admin.login.lead")}</p>
      </div>
      {apiMode === "mock" && (
        <p className="demo-note">{t("admin.login.demo", { email: adminMockDemo.email, password: adminMockDemo.password, code: adminMockDemo.code })}</p>
      )}
      <form className="form" noValidate onSubmit={submitPassword}>
        <FormError failure={failure} />
        <TextField id="admin-email" label={t("admin.login.email")} type="email" name="email" autoComplete="username" inputMode="email"
          autoCapitalize="none" autoCorrect="off" required value={email} onValue={setEmail} error={errors.email} />
        <PasswordField id="admin-password" label={t("admin.login.password")} name="password" autoComplete="current-password" required
          value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password} />
        <Button type="submit" block loading={submitting}>{t(submitting ? "admin.login.continuing" : "admin.login.continue")}</Button>
      </form>
    </div>
  );
}
