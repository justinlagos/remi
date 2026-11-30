import type { Metadata } from "next";
import type { ReactNode } from "react";
import { IntroCurtain } from "@/components/marketing/intro";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { siteUrl } from "@/lib/marketing-site";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import "@/styles/marketing.css";
import { marketingDisplayFont, marketingFont } from "./fonts";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { template: `%s | ${t("app.name")}`, default: t("app.name") },
  description: mt("site.description"),
};

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    // The page's own ground is white: the header samples it (data-tone) between the section panels.
    <div className={`mkt ${marketingFont.variable} ${marketingDisplayFont.variable}`} data-tone="light">
      {/* First in the body, so its inline script runs before anything paints. Landing page only. */}
      <IntroCurtain />
      <a className="skip-link" href="#content">{t("nav.skip")}</a>
      <SiteHeader />
      <main id="content" className="mkt-main">{children}</main>
      <SiteFooter />
    </div>
  );
}
