import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminLogin } from "@/components/admin/login";
import { t } from "@/messages/en";

export const metadata: Metadata = { title: t("admin.meta.login") };

export default function AdminLoginPage() {
  return <Suspense><AdminLogin /></Suspense>;
}
