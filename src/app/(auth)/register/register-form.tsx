"use client";

import { useState, type FormEvent } from "react";
import { CheckboxField, FormError, PasswordField, SelectField, TextField, focusFirstInvalid, type FormFailure } from "@/components/form";
import { Button } from "@/components/ui";
import { PASSWORD_MIN_LENGTH, RegisterRequest, api, apiMode } from "@/lib/api";
import { authErrorMessage, isEmail } from "@/lib/auth-errors";
import { t } from "@/messages/en";
import { AuthSwitch, useAuthFlow, useNextSuffix } from "../auth-shell";

// These pages are placeholders until the client supplies its legal text (docs/CONTENT-TODO.md).
const TERMS_HREF = "/legal/terms";
const PRIVACY_HREF = "/legal/privacy";

type Errors = { name?: string; email?: string; phone?: string; country?: string; password?: string; terms?: string };

/** Countries a sender can live in today (the corridors start in the UK and the US). */
const COUNTRIES = [{ value: "GB", label: t("auth.country.GB") }, { value: "US", label: t("auth.country.US") }];
/** "+44 7700 900123" and "+44-7700-900123" are read as "+447700900123". */
const cleanPhone = (value: string) => value.replace(/[\s().-]/g, "");

export function RegisterForm() {
  const { proceed } = useAuthFlow();
  const suffix = useNextSuffix();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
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
      phone: !phone.trim() ? t("auth.error.phoneRequired") : !RegisterRequest.shape.phone.safeParse(cleanPhone(phone)).success ? t("auth.error.phoneInvalid") : undefined,
      country: !country ? t("auth.error.countryRequired") : undefined,
      password: password.length < PASSWORD_MIN_LENGTH ? t("auth.error.passwordShort", { min: PASSWORD_MIN_LENGTH }) : undefined,
      terms: !agreed ? t("auth.error.termsRequired") : undefined,
    };
    setErrors(found);
    setFailure(null);
    if (focusFirstInvalid([
      ["register-name", found.name], ["register-email", found.email], ["register-phone", found.phone], ["register-country", found.country],
      ["register-password", found.password], ["register-terms", found.terms],
    ])) return;
    setSubmitting(true);
    try {
      // On success this screen is replaced, so `submitting` stays on until then.
      proceed(await api.register({ name: fullName, email: address, phone: cleanPhone(phone), country, password }), `/login/verify${suffix}`, { signUp: true });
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
        <TextField id="register-phone" label={t("auth.field.phone")} type="tel" name="phone" autoComplete="tel" inputMode="tel" required
          help={t("auth.phone.help")} value={phone} onChange={(event) => setPhone(event.target.value)} error={errors.phone} />
        <SelectField id="register-country" label={t("auth.field.country")} required value={country} onValue={setCountry}
          options={COUNTRIES} error={errors.country} />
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
