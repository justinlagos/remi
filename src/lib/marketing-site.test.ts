import { describe, expect, it } from "vitest";
import { FOOTER_SITEMAP } from "@/components/marketing/site-nav";
import { absoluteUrl, MARKETING_PATHS, pageMetadata, robotsRules, siteUrl, sitemapEntries } from "./marketing-site";

describe("marketing routes", () => {
  it("lists every public page once", () => {
    expect(MARKETING_PATHS).toEqual([
      "/", "/send-money", "/pricing", "/security", "/help", "/about",
      "/legal/terms", "/legal/privacy", "/legal/cookies", "/legal/complaints",
    ]);
    expect(new Set(MARKETING_PATHS).size).toBe(MARKETING_PATHS.length);
  });

  it("links every page except the landing page from the footer", () => {
    // The footer also links to sections and to log in and sign up; every public page must be there.
    const linked = new Set(FOOTER_SITEMAP.flatMap((group) => group.items.map((item) => item.href)));
    for (const path of MARKETING_PATHS.filter((page) => page !== "/")) expect(linked, path).toContain(path);
  });
});

describe("pageMetadata", () => {
  it("sets title, description, canonical path and Open Graph basics", () => {
    const meta = pageMetadata({ path: "/pricing", title: "Pricing", description: "How fees work." });
    expect(meta.title).toEqual({ absolute: "Pricing | Remi" });
    expect(meta.description).toBe("How fees work.");
    expect(meta.alternates?.canonical).toBe("/pricing");
    expect(meta.openGraph).toMatchObject({ title: "Pricing | Remi", description: "How fees work.", url: "/pricing", siteName: "Remi", locale: "en_GB", type: "website" });
  });
});

describe("sitemap and robots", () => {
  it("uses absolute addresses without a double slash", () => {
    expect(absoluteUrl("/")).toBe(`${siteUrl}/`);
    expect(absoluteUrl("pricing")).toBe(`${siteUrl}/pricing`);
    const urls = sitemapEntries().map((entry) => entry.url);
    expect(urls).toHaveLength(MARKETING_PATHS.length);
    expect(urls.every((url) => url.startsWith(siteUrl) && !url.slice(8).includes("//"))).toBe(true);
  });

  it("blocks the signed-in app but not the send money page", () => {
    const rules = robotsRules();
    const rule = Array.isArray(rules.rules) ? rules.rules[0]! : rules.rules;
    const disallow = ([] as string[]).concat(rule.disallow ?? []);
    expect(disallow).toContain("/home");
    expect(disallow).toContain("/send$");
    expect(disallow).toContain("/send/");
    expect(disallow.some((path) => "/send-money".startsWith(path) && !path.endsWith("$"))).toBe(false);
    expect(rules.sitemap).toBe(`${siteUrl}/sitemap.xml`);
  });
});
