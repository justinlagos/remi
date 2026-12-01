import type { Metadata } from "next";
import { KycSelfie } from "@/components/onboarding";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("onboarding.selfie.metaTitle") };

export default function Page() {
  return <KycSelfie />;
}
