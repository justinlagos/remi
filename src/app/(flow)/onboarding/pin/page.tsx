import type { Metadata } from "next";
import { PinSetup } from "@/components/onboarding";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("onboarding.pin.metaTitle") };

export default function Page() {
  return <PinSetup />;
}
