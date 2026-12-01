"use client";

import { Button } from "@/components/ui";
import { t } from "@/messages/en";

/** Loads the page the user asked for again: the service worker served this one in its place. */
export function RetryButton() {
  return <Button onClick={() => window.location.reload()}>{t("profile.offline.retry")}</Button>;
}
