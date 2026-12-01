import type { Metadata } from "next";
import { Suspense } from "react";
import { TransactionsScreen } from "@/components/admin/transactions";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("admin.tx.title") };

export default function Page() {
  return <Suspense><TransactionsScreen /></Suspense>;
}
