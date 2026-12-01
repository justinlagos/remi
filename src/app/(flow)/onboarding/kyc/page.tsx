import type { Metadata } from "next";
import { KycIntro } from "@/components/onboarding";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("onboarding.kyc.metaTitle") };

export default function Page() {
  return <KycIntro />;
}
