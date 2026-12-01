import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminSessionProvider } from "@/components/admin/session";
import { t } from "@/messages/en";

export const metadata: Metadata = {
  title: { template: t("admin.meta.template"), default: t("admin.meta.title") },
  robots: { index: false, follow: false },
};

/** The admin surface: its own session, separate from the customer's, around sign-in and the console. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminSessionProvider>{children}</AdminSessionProvider>;
}
