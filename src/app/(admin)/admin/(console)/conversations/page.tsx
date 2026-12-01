import type { Metadata } from "next";
import { ConversationsScreen } from "@/components/admin/conversations";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("admin.conv.title") };

export default function Page() {
  return <ConversationsScreen />;
}
