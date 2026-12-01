import type { Metadata } from "next";
import { MeetRemi } from "@/components/onboarding";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("onboarding.remi.metaTitle") };

export default function Page() {
  return <MeetRemi />;
}
