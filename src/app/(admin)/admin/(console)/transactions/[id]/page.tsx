import type { Metadata } from "next";
import { TransactionScreen } from "@/components/admin/transaction-detail";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("admin.meta.transaction") };

export default function Page() {
  return <TransactionScreen />;
}
