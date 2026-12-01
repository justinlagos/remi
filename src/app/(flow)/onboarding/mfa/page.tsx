import type { Metadata } from "next";
import { MfaSetup } from "@/components/onboarding";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("onboarding.mfa.metaTitle") };

export default function Page() {
  return <MfaSetup />;
}
