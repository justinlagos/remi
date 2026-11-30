import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@/messages/en";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: t("auth.register.metaTitle") };

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
