import Link from "next/link";
import { Logo } from "@/components/logo";
import { FOOTER_GROUPS } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";
import { Placeholder } from "./placeholder";

/** Footer on Midnight with the reversed lockup. */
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
            {FOOTER_GROUPS.map((group) => (
              <div key={group.title}>
                <h2 className="mkt-footer__heading">{mt(group.title)}</h2>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.href}><Link href={item.href} className="mkt-footer__link">{mt(item.label)}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <section className="mkt-footer__reg" aria-labelledby="regulatory-title">
          <h2 id="regulatory-title" className="mkt-footer__heading">{mt("footer.regulatory.title")}</h2>
          <Placeholder text={[mt("footer.regulatory.body"), mt("footer.company.body")]} />
        </section>
      </div>
    </footer>
  );
}
