import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@/messages/en";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: t("auth.login.metaTitle") };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
