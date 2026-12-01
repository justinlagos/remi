import type { ReactNode } from "react";
import { OnboardingFrame } from "@/components/onboarding";

/** Onboarding screens share one frame (step indicator, back), kept mounted between them. */
export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return <OnboardingFrame>{children}</OnboardingFrame>;
}
