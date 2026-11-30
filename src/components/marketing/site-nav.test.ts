import { describe, expect, it } from "vitest";
import { MARKETING_PATHS } from "@/lib/marketing-site";
import { marketingEn } from "@/messages/marketing.en";
import { destinationHref, FOOTER_SITEMAP, isCurrentHref, NAV_LINKS, NAV_PANELS } from "./site-nav";

describe("site navigation", () => {
  it("links every public page from the footer sitemap", () => {
    const pages = new Set(FOOTER_SITEMAP.flatMap((group) => group.items.map((item) => item.href.split(/[?#]/)[0] || "/")));
    for (const path of MARKETING_PATHS.filter((path) => path !== "/")) expect(pages, path).toContain(path);
  });

  it("has two panels with four described links each, then Pricing and Help", () => {
    expect(NAV_PANELS.map((panel) => panel.label)).toEqual(["nav.sendMoney", "nav.account"]);
    for (const panel of NAV_PANELS) {
      expect(panel.links).toHaveLength(4);
      for (const link of panel.links) expect(link.body && marketingEn[link.body]).toBeTruthy();
    }
    expect(NAV_LINKS.map((link) => link.href)).toEqual(["/pricing", "/help"]);
  });

  it("only ever links to public pages or the auth screens", () => {
    const hrefs = [...NAV_PANELS.flatMap((panel) => [panel.featured.href, ...panel.links.map((link) => link.href)]), ...FOOTER_SITEMAP.flatMap((group) => group.items.map((item) => item.href))];
    for (const href of hrefs) expect([...MARKETING_PATHS, "/login", "/register"], href).toContain(href.split(/[?#]/)[0] || "/");
  });

  it("marks a page as current, but never for a hash or a query link", () => {
    expect(isCurrentHref("/pricing", "/pricing")).toBe(true);
    expect(isCurrentHref("/legal/terms", "/legal")).toBe(true);
    expect(isCurrentHref("/pricing", "/help")).toBe(false);
    expect(isCurrentHref("/help", "/help#topic-account")).toBe(false);
    expect(isCurrentHref("/send-money", destinationHref("NGN"))).toBe(false);
  });

  it("builds a currency link for the send money page", () => {
    expect(destinationHref("NGN")).toBe("/send-money?to=NGN");
  });

  it("keeps copy free of em dashes", () => {
    const keys = [...NAV_PANELS.flatMap((panel) => [panel.label, panel.featured.title, panel.featured.body, panel.featured.link, ...panel.links.flatMap((link) => [link.label, link.body!])]), ...FOOTER_SITEMAP.map((group) => group.title)];
    for (const key of keys) expect(marketingEn[key]).not.toMatch(/—/);
  });
});
