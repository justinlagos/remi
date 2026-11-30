import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@/messages/en";
import { SendFlow } from "./send-flow";

export const metadata: Metadata = { title: t("send.flow.title") };

export default function SendPage() {
  return (
    <Suspense>
      <SendFlow />
    </Suspense>
  );
}
