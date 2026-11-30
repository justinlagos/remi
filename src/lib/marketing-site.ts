import type { Metadata, MetadataRoute } from "next";
import { t } from "@/messages/en";
import type { MarketingKey } from "@/messages/marketing.en";

/** Public address of the marketing site. Set NEXT_PUBLIC_SITE_URL in production. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export const LEGAL_DOCS = ["terms", "privacy", "cookies", "complaints"] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];

type NavItem = { href: string; label: MarketingKey };

export const PRIMARY_NAV: NavItem[] = [
  { href: "/send-money", label: "nav.sendMoney" },
  { href: "/pricing", label: "nav.pricing" },
  { href: "/security", label: "nav.security" },
  { href: "/help", label: "nav.help" },
  { href: "/about", label: "nav.about" },
];

export const FOOTER_GROUPS: { title: MarketingKey; items: NavItem[] }[] = [
  { title: "footer.product", items: [PRIMARY_NAV[0]!, PRIMARY_NAV[1]!, PRIMARY_NAV[2]!] },
  { title: "footer.company", items: [PRIMARY_NAV[4]!, PRIMARY_NAV[3]!] },
  { title: "footer.legal", items: LEGAL_DOCS.map((doc) => ({ href: `/legal/${doc}`, label: `legal.${doc}` as const })) },
];

/** Auth screens live on another branch. Links to them must not prefetch until they exist. */
export const AUTH_ROUTES = { logIn: "/login", signUp: "/register" } as const;

/** Every public page, in sitemap order. */
export const MARKETING_PATHS = ["/", ...PRIMARY_NAV.map((item) => item.href), ...LEGAL_DOCS.map((doc) => `/legal/${doc}`)];

export function absoluteUrl(path: string): string {
  return siteUrl + (path.startsWith("/") ? path : `/${path}`);
}

/** Title, description, canonical address and Open Graph basics for one marketing page. */
export function pageMetadata({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  // Absolute, because a layout's title template does not reach the page in its own segment (the landing page).
  const fullTitle = `${title} | ${t("app.name")}`;
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName: t("app.name"),
      locale: "en_GB",
      type: "website",
    },
  };
}

export function sitemapEntries(): MetadataRoute.Sitemap {
  return MARKETING_PATHS.map((path) => ({
    url: absoluteUrl(path),
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : path.startsWith("/legal/") ? 0.3 : 0.7,
  }));
}

/** Signed-in areas of the web app. Kept out of search results. */
export const APP_PATHS = ["/home", "/transactions", "/balances", "/recipients", "/send"] as const;

/** Crawlers may read the marketing pages but not the signed-in app. */
export function robotsRules(): MetadataRoute.Robots {
  // A trailing slash on "/send/" keeps "/send-money" crawlable while blocking the send flow.
  const disallow = APP_PATHS.flatMap((path) => [path === "/send" ? "/send$" : path, `${path}/`]);
  return { rules: [{ userAgent: "*", allow: "/", disallow }], sitemap: absoluteUrl("/sitemap.xml") };
}
