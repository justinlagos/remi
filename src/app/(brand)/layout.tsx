import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteUrl } from "@/lib/marketing-site";
import { t } from "@/messages/en";
import "@/styles/brand.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { template: `%s | ${t("app.name")}`, default: t("app.name") },
};

/** Brand standards: /brand and its print version. Styles live in brand.css, classes start with bs-. */
export default function BrandLayout({ children }: { children: ReactNode }) {
  return <div className="bs">{children}</div>;
}
