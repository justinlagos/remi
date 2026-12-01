/**
 * Onboarding routing, worked out from `GET /onboarding` (the backend decides which steps exist,
 * which are done and which are required). Pure functions, so the auth screens and every
 * onboarding screen agree on where a user goes next.
 */
import { PIN_PATTERN, type Kyc, type KycDocumentType, type Onboarding, type OnboardingStep } from "@/lib/api/types";
import { safeNextPath } from "@/lib/safe-redirect";

/** Where Remi lives once onboarding is over. */
export const AFTER_ONBOARDING = "/remi";
export const ONBOARDING_HOME = "/onboarding";

export const STEP_PATH: Record<OnboardingStep, string> = {
  SET_PIN: "/onboarding/pin",
  ENABLE_MFA: "/onboarding/mfa",
  KYC_INTRO: "/onboarding/kyc",
  MEET_REMI: "/onboarding/meet-remi",
};

/** The order the step indicator shows. */
export const STEP_ORDER: OnboardingStep[] = ["SET_PIN", "ENABLE_MFA", "KYC_INTRO", "MEET_REMI"];

export const DOCUMENT_TYPES: KycDocumentType[] = ["PASSPORT", "DRIVING_LICENCE", "NATIONAL_ID"];

/** The first step not done yet, in the backend's order. Null when every step is done. */
export function firstUnfinished(onboarding: Onboarding): OnboardingStep | null {
  return onboarding.steps.find((step) => !step.done)?.step ?? null;
}

/** The screen for the first unfinished step, or Remi when there is none. */
export function onboardingPath(onboarding: Onboarding): string {
  const step = firstUnfinished(onboarding);
  return step ? STEP_PATH[step] : AFTER_ONBOARDING;
}

/** True while a step the backend requires (the PIN) is not done. */
export function needsOnboarding(onboarding: Onboarding): boolean {
  return onboarding.steps.some((step) => step.required && !step.done);
}

/**
 * Where to go after signing in or signing up: onboarding while a required step is unfinished,
 * otherwise the safe `next` path, otherwise Remi.
 */
export function afterSignInPath(onboarding: Onboarding | null, next: string | null | undefined): string {
  if (onboarding && needsOnboarding(onboarding)) return ONBOARDING_HOME;
  return safeNextPath(next) ?? AFTER_ONBOARDING;
}

/** Which step of the indicator a path belongs to (-1 for the start screen). */
export function stepIndexFor(pathname: string): number {
  const step = (Object.keys(STEP_PATH) as OnboardingStep[])
    .find((key) => pathname === STEP_PATH[key] || pathname.startsWith(`${STEP_PATH[key]}/`));
  return step ? STEP_ORDER.indexOf(step) : -1;
}

/** A `?return=` value, if it is a same-site path. */
export function returnPathFrom(value: string | null | undefined): string | null {
  return safeNextPath(value);
}

/** `href` carrying the return path along, so a sub-step can still go back where the user came from. */
export function withReturn(href: string, returnTo: string | null): string {
  if (!returnTo) return href;
  const joiner = href.includes("?") ? "&" : "?";
  return `${href}${joiner}return=${encodeURIComponent(returnTo)}`;
}

/**
 * The back button of each onboarding screen. A screen opened with a return path goes back there;
 * otherwise back is the screen before it. The first screen, the start screen and the result of a
 * submitted check have none.
 */
export function backPathFor(pathname: string, returnTo: string | null): string | null {
  switch (pathname) {
    case STEP_PATH.SET_PIN: return returnTo;
    case STEP_PATH.ENABLE_MFA: return returnTo ?? STEP_PATH.SET_PIN;
    case STEP_PATH.KYC_INTRO: return returnTo ?? STEP_PATH.ENABLE_MFA;
    case "/onboarding/kyc/document": return withReturn(STEP_PATH.KYC_INTRO, returnTo);
    case "/onboarding/kyc/selfie": return withReturn("/onboarding/kyc/document", returnTo);
    case STEP_PATH.MEET_REMI: return STEP_PATH.KYC_INTRO;
    default: return null;
  }
}

/** The set-up key in groups of four, easier to type: "REMI 4DEM O7KQ". */
export function groupSecret(secret: string): string {
  return secret.replace(/\s+/g, "").match(/.{1,4}/g)?.join(" ") ?? "";
}

/** Digits only, at most `max`: a pasted "123 456" becomes "123456". */
export function digitsOnly(value: string, max: number): string {
  return value.replace(/\D/g, "").slice(0, max);
}

/** The contents of the downloaded recovery codes file. */
export function recoveryCodesText(codes: string[], heading: string, note: string): string {
  return [heading, "", ...codes, "", note, ""].join("\n");
}

/** Largest photo accepted for an identity check, in MB. */
export const PHOTO_MAX_MB = 15;

export type PhotoProblem = "empty" | "notImage" | "tooLarge";

/** Why a chosen file cannot be used as a photo, or null when it can. Checked again by the backend. */
export function photoProblem(file: { size: number; type: string }): PhotoProblem | null {
  if (file.size <= 0) return "empty";
  // Some phones leave the type empty for camera photos; accept those and let the backend check.
  if (file.type && !file.type.startsWith("image/")) return "notImage";
  if (file.size > PHOTO_MAX_MB * 1024 * 1024) return "tooLarge";
  return null;
}

/**
 * What pressing Continue on the PIN step does. The first entry must be 4 to 6 digits, then the
 * same digits again; a second entry that differs starts over.
 */
export type PinOutcome = "short" | "confirm" | "mismatch" | "submit";
export function pinOutcome(stage: "create" | "confirm", pin: string, first: string): PinOutcome {
  if (!PIN_PATTERN.test(pin)) return "short";
  if (stage === "create") return "confirm";
  return pin === first ? "submit" : "mismatch";
}

/** The state the identity check's result screen shows. `waited` is true once the calm checking state has run its course. */
export type KycView = "loading" | "error" | "checking" | "review" | "approved" | "rejected" | "none";
export function kycView(kyc: Pick<Kyc, "status"> | undefined, failed: boolean, waited: boolean): KycView {
  if (!kyc) return failed ? "error" : "loading";
  switch (kyc.status) {
    case "IN_REVIEW": return waited ? "review" : "checking";
    case "APPROVED": return "approved";
    case "REJECTED": return "rejected";
    default: return "none";
  }
}
