import type { Metadata } from "next";
import { OutboxScreen } from "@/components/admin/outbox";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("admin.outbox.title") };

export default function Page() {
  return <OutboxScreen />;
}
