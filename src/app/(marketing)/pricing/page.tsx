import type { Metadata } from "next";
import { MEDIA } from "@/components/marketing/media";
import { Block, PageBody, PageHero } from "@/components/marketing/page-parts";
import { Placeholder } from "@/components/marketing/placeholder";
import { QuoteCalculator } from "@/components/marketing/quote-calculator";
import { apiMode } from "@/lib/api";
import { pageMetadata } from "@/lib/marketing-site";
import { mt, type MarketingKey } from "@/messages/marketing.en";

export const metadata: Metadata = pageMetadata({ path: "/pricing", title: mt("pricing.meta.title"), description: mt("pricing.meta.description") });

const HOW = [
  { title: "pricing.how.fee.title", body: "pricing.how.fee.body" },
  { title: "pricing.how.rate.title", body: "pricing.how.rate.body" },
  { title: "pricing.how.total.title", body: "pricing.how.total.body" },
] satisfies { title: MarketingKey; body: MarketingKey }[];

export default function PricingPage() {
  return (
    <>
      <PageHero title={mt("pricing.title")} lead={mt("pricing.lead")} image={MEDIA.detailTable} copy="end" />
      <PageBody>
        <Block id="how-title" title={mt("pricing.how.title")}>
          <div className="mkt-cards">
            {HOW.map((item) => (
              <div key={item.title}>
                <h3>{mt(item.title)}</h3>
                <p>{mt(item.body)}</p>
              </div>
            ))}
          </div>
        </Block>
        <QuoteCalculator breakdown lead={mt("pricing.calc.lead")}
          aside={apiMode === "mock" && (
            <section className="mkt-callout" aria-labelledby="demo-title">
              <h3 id="demo-title">{mt("pricing.demo.title")}</h3>
              <p>{mt("pricing.demo.body")}</p>
            </section>
          )} />
        <Block id="schedule-title" title={mt("pricing.schedule.title")}>
          <Placeholder text={mt("pricing.schedule.placeholder")} />
          <Placeholder text={mt("pricing.margin.placeholder")} />
          <Placeholder text={mt("pricing.thirdParty.placeholder")} />
        </Block>
      </PageBody>
    </>
  );
}
