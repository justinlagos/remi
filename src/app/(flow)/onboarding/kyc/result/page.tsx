import type { Metadata } from "next";
import { KycResult } from "@/components/onboarding";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("onboarding.result.metaTitle") };

export default function Page() {
  return <KycResult />;
}
