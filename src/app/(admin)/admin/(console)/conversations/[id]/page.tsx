import type { Metadata } from "next";
import { ConversationScreen } from "@/components/admin/conversation-detail";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("admin.meta.conversation") };

export default function Page() {
  return <ConversationScreen />;
}
