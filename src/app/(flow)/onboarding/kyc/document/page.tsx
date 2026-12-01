import type { Metadata } from "next";
import { KycDocument } from "@/components/onboarding";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("onboarding.document.metaTitle") };

export default function Page() {
  return <KycDocument />;
}
