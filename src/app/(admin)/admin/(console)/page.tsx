import type { Metadata } from "next";
import { OverviewScreen } from "@/components/admin/overview";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("admin.overview.title") };

export default function Page() {
  return <OverviewScreen />;
}
