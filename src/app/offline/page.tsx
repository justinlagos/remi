import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { ShellIcon } from "@/components/profile/icons";
import { t } from "@/messages/en";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = { title: `${t("profile.offline.metaTitle")} | ${t("app.name")}`, robots: { index: false } };

/**
 * What the service worker (public/sw.js) shows in place of a page when the network is down.
 * It is cached when the worker installs, with the styles and scripts it needs, so it renders
 * offline. Plain copy: what happened and what to do.
 */
export default function OfflinePage() {
  return (
    <main className="offline">
      <div className="offline__card">
        <Logo height={28} />
        <span className="offline__mark" aria-hidden="true"><ShellIcon name="wifiOff" size={28} /></span>
        <div className="offline__text">
          <h1>{t("profile.offline.title")}</h1>
          <p>{t("profile.offline.body")}</p>
        </div>
        <RetryButton />
      </div>
    </main>
  );
}
