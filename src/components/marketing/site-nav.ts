import type { Corridor } from "@/lib/api/types";
import { AUTH_ROUTES, LEGAL_DOCS } from "@/lib/marketing-site";
import type { MarketingKey } from "@/messages/marketing.en";

/**
 * The site's navigation: the header's two panels, its plain links, and the footer's sitemap.
 * One model, so the desktop menu, the phone menu and the footer cannot drift apart.
 *
 * Panel links go to the page or section that answers them. The account features have no pages of
 * their own on the public site, so they go to the help topic or page that explains them.
 */
export type NavLink = { href: string; label: MarketingKey; body?: MarketingKey };

export type NavPanel = {
  id: "send" | "account";
  label: MarketingKey;
  /** The featured card at the start of the panel. */
  featured: { href: string; title: MarketingKey; body: MarketingKey; link: MarketingKey };
  links: NavLink[];
  /** The send panel lists the currencies money can be sent to (api.getCorridors()) beside its links. */
  destinations?: boolean;
};

/** The first-screen quote on the landing page. */
export const QUOTE_HREF = "/#quote-title";

/** The currencies money can be sent to, once each, in the order of the corridors. */
export const targetsOf = (corridors: Corridor[]) => [...new Set(corridors.map((corridor) => corridor.targetCurrency))];

/** Where a currency in the menu leads: the send money page with that currency chosen. */
export const destinationHref = (code: string) => `/send-money?to=${encodeURIComponent(code)}`;

export const NAV_PANELS: NavPanel[] = [
  {
    id: "send",
    label: "nav.sendMoney",
    featured: { href: "/send-money", title: "nav.send.abroad", body: "nav.send.featured.body", link: "home.products.send.link" },
    links: [
      { href: "/send-money", label: "nav.send.abroad", body: "nav.send.abroad.body" },
      { href: "/pricing", label: "nav.send.fees", body: "nav.send.fees.body" },
      { href: QUOTE_HREF, label: "nav.send.rate", body: "nav.send.rate.body" },
      { href: "/help#topic-sending", label: "nav.send.track", body: "nav.send.track.body" },
    ],
    destinations: true,
  },
  {
    id: "account",
    label: "nav.account",
    featured: { href: "/help#topic-account", title: "home.products.pay.title", body: "nav.account.featured.body", link: "home.products.pay.link" },
    links: [
      { href: "/help#topic-account", label: "nav.account.payments", body: "nav.account.payments.body" },
      { href: "/help#topic-account", label: "nav.account.limits", body: "nav.account.limits.body" },
      { href: "/help#topic-sending", label: "nav.account.recipients", body: "nav.account.recipients.body" },
      { href: "/security", label: "nav.account.security", body: "nav.account.security.body" },
    ],
  },
];

/** The plain links after the two panels. */
export const NAV_LINKS: NavLink[] = [
  { href: "/pricing", label: "nav.pricing" },
  { href: "/help", label: "nav.help" },
];

/** The footer: every public page, in labelled columns. */
export const FOOTER_SITEMAP: { title: MarketingKey; items: NavLink[] }[] = [
  {
    title: "footer.send",
    items: [
      { href: "/send-money", label: "nav.send.abroad" },
      { href: "/pricing", label: "nav.pricing" },
      { href: QUOTE_HREF, label: "nav.send.rate" },
      { href: "/help#topic-sending", label: "nav.send.track" },
    ],
  },
  {
    title: "nav.account",
    items: [
      { href: "/help#topic-account", label: "nav.account.payments" },
      { href: "/security", label: "nav.account.security" },
      { href: AUTH_ROUTES.logIn, label: "nav.logIn" },
      { href: AUTH_ROUTES.signUp, label: "nav.signUp" },
    ],
  },
  {
    title: "footer.company",
    items: [
      { href: "/about", label: "nav.about" },
      { href: "/help", label: "nav.help" },
      { href: "/help#contact-title", label: "nav.contact" },
    ],
  },
  { title: "footer.legal", items: LEGAL_DOCS.map((doc) => ({ href: `/legal/${doc}`, label: `legal.${doc}` as const })) },
];

/** Whether a link points at the page being shown (hash links never mark a page as current). */
export function isCurrentHref(pathname: string, href: string): boolean {
  if (href.includes("#") || href.includes("?")) return false;
  return pathname === href || pathname.startsWith(href + "/");
}
