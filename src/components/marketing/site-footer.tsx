import Link from "next/link";
import { Logo } from "@/components/logo";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";
import { ImportantInfo } from "./important-info";
import { Placeholder } from "./placeholder";
import { FOOTER_SITEMAP } from "./site-nav";

const AUTH_HREFS: string[] = Object.values(AUTH_ROUTES);

/**
 * Footer: a Midnight panel with the reversed lockup, the whole site in labelled columns (every
 * public page, and the sections the menu links to), and the Important information block.
 * No social links.
 */
export function SiteFooter() {
  return (
    <footer className="mkt-footer" data-tone="dark">
      <div className="mkt-container">
        <div className="mkt-footer__top">
          <div className="mkt-footer__brand">
            <Link href="/" className="mkt-logo"><Logo colourway="reversed" height={32} /></Link>
            <p>{mt("site.description")}</p>
          </div>
          <nav aria-label={mt("footer.label")} className="mkt-footer__nav">
            {FOOTER_SITEMAP.map((group) => (
              <div key={group.title}>
                <h2 className="mkt-footer__heading">{mt(group.title)}</h2>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.label}>
                      <Link href={item.href} className="mkt-footer__link" prefetch={AUTH_HREFS.includes(item.href) ? false : undefined}>{mt(item.label)}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mkt-footer__reg">
          {/* The legal and regulatory slots, grouped in one designed block until the client's text arrives. */}
          <ImportantInfo id="footer-info-title" level={2}>
            <Placeholder tone="quiet" text={[mt("footer.regulatory.body"), mt("footer.company.body")]} />
          </ImportantInfo>
        </div>
      </div>
    </footer>
  );
}
