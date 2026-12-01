import type { Metadata } from "next";
import { ProvidersScreen } from "@/components/admin/providers";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("admin.providers.title") };

export default function Page() {
  return <ProvidersScreen />;
}
