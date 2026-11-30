import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { siteUrl } from "@/lib/marketing-site";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import "@/styles/marketing.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { template: `%s | ${t("app.name")}`, default: t("app.name") },
  description: mt("site.description"),
};

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mkt">
      <a className="skip-link" href="#content">{t("nav.skip")}</a>
      <SiteHeader />
      <main id="content" className="mkt-main">{children}</main>
      <SiteFooter />
    </div>
  );
}
