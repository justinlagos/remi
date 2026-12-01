/**
 * Onboarding after sign-up, KYC tiers (simulated) and the security set-up (Remi Boost).
 * Copy is in src/messages/onboarding.en.ts, styles in src/styles/onboarding.css (classes `onb-`).
 */
export { OnboardingFrame, useLockNavigation } from "./frame";
export { KycDocument } from "./kyc-document";
export { KycIntro } from "./kyc-intro";
export { KycResult } from "./kyc-result";
export { KycSelfie } from "./kyc-selfie";
export { MeetRemi, OnboardingStart } from "./meet-remi";
export { MfaSetup } from "./mfa-setup";
export { PinSetup } from "./pin-setup";
export { afterSignInPath, needsOnboarding, onboardingPath } from "./steps";
