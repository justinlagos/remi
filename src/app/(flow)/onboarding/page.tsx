import type { Metadata } from "next";
import { OnboardingStart } from "@/components/onboarding";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("onboarding.flow.title") };

export default function Page() {
  return <OnboardingStart />;
}
