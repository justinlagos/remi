import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@/messages/en";
import { AddRecipientFlow } from "./add-recipient-flow";

export const metadata: Metadata = { title: t("addRecipient.flow.title") };

export default function AddRecipientPage() {
  return (
    <Suspense>
      <AddRecipientFlow />
    </Suspense>
  );
}
