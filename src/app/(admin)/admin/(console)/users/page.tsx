import type { Metadata } from "next";
import { UsersScreen } from "@/components/admin/users";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("admin.users.title") };

export default function Page() {
  return <UsersScreen />;
}
