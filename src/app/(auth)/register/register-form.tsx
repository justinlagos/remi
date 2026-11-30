"use client";

import { useState, type FormEvent } from "react";
import { CheckboxField, FormError, PasswordField, TextField, focusFirstInvalid, type FormFailure } from "@/components/form";
import { Button } from "@/components/ui";
import { PASSWORD_MIN_LENGTH, api, apiMode } from "@/lib/api";
import { authErrorMessage, isEmail } from "@/lib/auth-errors";
import { t } from "@/messages/en";
import { AuthSwitch, useAuthFlow, useNextSuffix } from "../auth-shell";

// These pages are placeholders until the client supplies its legal text (docs/CONTENT-TODO.md).
const TERMS_HREF = "/legal/terms";
const PRIVACY_HREF = "/legal/privacy";

type Errors = { name?: string; email?: string; password?: string; terms?: string };

export function RegisterForm() {
  const { proceed } = useAuthFlow();
  const suffix = useNextSuffix();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<FormFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const fullName = name.trim();
    const address = email.trim();
    const found: Errors = {
      name: !fullName ? t("auth.error.nameRequired") : undefined,
      email: !address ? t("auth.error.emailRequired") : !isEmail(address) ? t("auth.error.emailInvalid") : undefined,
      password: password.length < PASSWORD_MIN_LENGTH ? t("auth.error.passwordShort", { min: PASSWORD_MIN_LENGTH }) : undefined,
      terms: !agreed ? t("auth.error.termsRequired") : undefined,
    };
    setErrors(found);
    setFailure(null);
    if (focusFirstInvalid([["register-name", found.name], ["register-email", found.email], ["register-password", found.password], ["register-terms", found.terms]])) return;
    setSubmitting(true);
    try {
      // On success this screen is replaced, so `submitting` stays on until then.
      proceed(await api.register({ name: fullName, email: address, password }), `/login/verify${suffix}`);
    } catch (reason) {
      setFailure({ message: authErrorMessage(reason, "register") });
      setSubmitting(false);
    }
  }

  return (
    <div className="stack stack--lg">
      <h1 className="title-screen">{t("auth.register.title")}</h1>
      {apiMode === "mock" && <p className="demo-note">{t("auth.demo.register")}</p>}
      <form className="form" noValidate onSubmit={submit}>
        <FormError failure={failure} />
        <TextField id="register-name" label={t("auth.field.name")} name="name" autoComplete="name" required
          value={name} onChange={(event) => setName(event.target.value)} error={errors.name} />
        <TextField id="register-email" label={t("auth.field.email")} type="email" name="email" autoComplete="email" inputMode="email"
          autoCapitalize="none" autoCorrect="off" spellCheck={false} required
          value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email} />
        <PasswordField id="register-password" label={t("auth.field.password")} name="password" autoComplete="new-password" required
          minLength={PASSWORD_MIN_LENGTH} help={t("auth.password.rule", { min: PASSWORD_MIN_LENGTH })}
          value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password} />
        <CheckboxField id="register-terms" required checked={agreed} onChecked={setAgreed} error={errors.terms} label={<>
          {t("auth.register.agree")} <a className="text-link" href={TERMS_HREF}>{t("auth.register.terms")}</a> {t("auth.register.and")} <a className="text-link" href={PRIVACY_HREF}>{t("auth.register.privacy")}</a>
        </>} />
        <Button type="submit" block loading={submitting}>{t(submitting ? "auth.register.submitting" : "auth.register.submit")}</Button>
      </form>
      <AuthSwitch question={t("auth.register.haveAccount")} href={`/login${suffix}`} label={t("auth.register.login")} />
    </div>
  );
}
