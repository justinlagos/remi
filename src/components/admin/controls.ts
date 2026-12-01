import type { ProviderControls } from "@/lib/api/admin";

/**
 * The provider controls a fresh demo starts with. The contract has no reset endpoint, so "Reset to
 * defaults" on the Providers screen sends these values. A unit test keeps them equal to the mock's
 * own defaults (`DEFAULT_CONTROLS` in mock-store.ts).
 */
export const DEFAULT_PROVIDER_CONTROLS: ProviderControls = {
  cardCharge: "SUCCESS", bankTransfer: "CONFIRM", kyc: "APPROVE", kycDelaySeconds: 6,
  aml: "APPROVE", payout: "SUCCESS", stepSeconds: 2, agentAvailable: true,
};

/** The choices of each control that has a fixed list, in the order the screen shows them. */
export const CONTROL_CHOICES = {
  cardCharge: ["SUCCESS", "DECLINE", "TIMEOUT", "DELAYED"],
  bankTransfer: ["CONFIRM", "DELAYED", "NEVER"],
  kyc: ["APPROVE", "REJECT", "REVIEW"],
  aml: ["APPROVE", "REVIEW", "BLOCK"],
  payout: ["SUCCESS", "FAIL", "TIMEOUT"],
} as const satisfies { [K in keyof ProviderControls]?: readonly ProviderControls[K][] };

export type ChoiceControl = keyof typeof CONTROL_CHOICES;
export const CHOICE_CONTROLS = Object.keys(CONTROL_CHOICES) as ChoiceControl[];

/** Limits of the number controls, as in the contract's schema. */
export const NUMBER_LIMITS = { kycDelaySeconds: { min: 0, max: 120, step: 1 }, stepSeconds: { min: 0.5, max: 60, step: 0.5 } } as const;
