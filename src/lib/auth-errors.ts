import { ApiError, AuthApiError } from "@/lib/api/types";
import { t } from "@/messages/en";

type AuthStep = "login" | "challenge" | "resend" | "register";

/** What a form shows after a failed submit: the problem, and a warning about attempts left. */
export type AuthFailure = { message: string; detail?: string };

/**
 * Turns a failed auth call into copy for the person. Known HTTP statuses map to our own
 * wording so the mock and a real backend read the same; anything else falls back to the
 * API layer's message.
 */
export function authErrorMessage(reason: unknown, step: AuthStep): string {
  const status = reason instanceof ApiError ? reason.status : undefined;
  if (status === 429) return t(step === "resend" ? "auth.error.tooManyCodes" : "auth.error.tooMany");
  if (step === "login" && (status === 401 || status === 422)) return t("auth.error.credentials");
  if (step === "challenge" && (status === 401 || status === 422)) return t("auth.error.code");
  if ((step === "challenge" || step === "resend") && (status === 404 || status === 410)) return t("auth.error.expired");
  if (step === "register" && status === 409) return t("auth.error.emailTaken");
  if (step === "register" && (status === 400 || status === 422)) return t("auth.error.details");
  if (status === undefined && reason instanceof ApiError) return reason.message;
  return t("auth.error.generic");
}

/** The message plus, when the backend says how many tries are left, a warning before the lock. */
export function authFailure(reason: unknown, step: AuthStep): AuthFailure {
  const left = reason instanceof AuthApiError ? reason.info.attemptsRemaining : undefined;
  const detail = left === undefined ? undefined : left === 1 ? t("auth.error.attemptLeft") : t("auth.error.attemptsLeft", { count: left });
  return { message: authErrorMessage(reason, step), detail };
}

export type AuthLock = { until: string | null };

/** The lock to show when the backend answered 423 Locked, or null for any other failure. */
export function authLock(reason: unknown): AuthLock | null {
  if (!(reason instanceof ApiError) || reason.status !== 423) return null;
  const until = reason instanceof AuthApiError ? reason.info.lockedUntil : undefined;
  return { until: until && !Number.isNaN(Date.parse(until)) ? until : null };
}

/** True when the one-time code step can no longer be completed and must be restarted. */
export function isExpiredChallenge(reason: unknown): boolean {
  return reason instanceof ApiError && (reason.status === 404 || reason.status === 410);
}

/** Deliberately loose: the backend decides what a valid address is. */
export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
