"use client";

import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { FormError, PasswordField, TextField, focusFirstInvalid, type FormFailure } from "@/components/form";
import { Button } from "@/components/ui";
import { api, apiMode, mockDemo } from "@/lib/api";
import { authFailure, authLock, isEmail, type AuthLock } from "@/lib/auth-errors";
import { t } from "@/messages/en";
import { AuthSwitch, LockedNotice, useAuthFlow, useNextSuffix } from "../auth-shell";

type Errors = { email?: string; password?: string };

export function LoginForm() {
  const { proceed } = useAuthFlow();
  const suffix = useNextSuffix();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<FormFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lock, setLock] = useState<AuthLock | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    const found: Errors = {
      email: !address ? t("auth.error.emailRequired") : !isEmail(address) ? t("auth.error.emailInvalid") : undefined,
      password: !password ? t("auth.error.passwordRequired") : undefined,
    };
    setErrors(found);
    setFailure(null);
    if (focusFirstInvalid([["login-email", found.email], ["login-password", found.password]])) return;
    setSubmitting(true);
    try {
      // On success this screen is replaced, so `submitting` stays on until then.
      proceed(await api.login({ email: address, password }), `/login/verify${suffix}`, { signUp: false });
    } catch (reason) {
      setLock(authLock(reason));
      setFailure(authFailure(reason, "login"));
      setSubmitting(false);
    }
  }

  // Back to an empty form for another account, with focus on its first field.
  function startOver() {
    flushSync(() => { setLock(null); setFailure(null); setErrors({}); setEmail(""); setPassword(""); });
    document.getElementById("login-email")?.focus();
  }

  if (lock) return <LockedNotice lock={lock} action={<Button block onClick={startOver}>{t("auth.locked.otherAccount")}</Button>} />;

  return (
    <div className="stack stack--lg">
      <h1 className="title-screen">{t("auth.login.title")}</h1>
      {apiMode === "mock" && (
        <p className="demo-note">
          {t("auth.demo.login")} <strong>{mockDemo.password}</strong>. {t("auth.demo.lock", { count: mockDemo.maxFailedAttempts, minutes: mockDemo.lockMinutes })}
        </p>
      )}
      <form className="form" noValidate onSubmit={submit}>
        <FormError failure={failure} />
        <TextField id="login-email" label={t("auth.field.email")} type="email" name="email" autoComplete="email" inputMode="email"
          autoCapitalize="none" autoCorrect="off" spellCheck={false} required
          value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email} />
        <PasswordField id="login-password" label={t("auth.field.password")} name="password" autoComplete="current-password" required
          value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password} />
        <Button type="submit" block loading={submitting}>{t(submitting ? "auth.login.submitting" : "auth.login.submit")}</Button>
      </form>
      <AuthSwitch question={t("auth.login.noAccount")} href={`/register${suffix}`} label={t("auth.login.register")} />
    </div>
  );
}
