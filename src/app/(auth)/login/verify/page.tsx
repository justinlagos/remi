import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@/messages/en";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: t("auth.verify.metaTitle") };

export default function VerifyPage() {
  return (
    <Suspense>
      <VerifyForm />
    </Suspense>
  );
}
