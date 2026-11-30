import type { Metadata } from "next";
import { TextLink } from "@/components/marketing/cta-link";
import { Faq, FAQ_SENDING } from "@/components/marketing/faq";
import { MEDIA } from "@/components/marketing/media";
import { Block, BulletList, PageHero } from "@/components/marketing/page-parts";
import { Placeholder } from "@/components/marketing/placeholder";
import { QuoteCalculator } from "@/components/marketing/quote-calculator";
import { pageMetadata } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";

export const metadata: Metadata = pageMetadata({ path: "/send-money", title: mt("sendMoney.meta.title"), description: mt("sendMoney.meta.description") });

export default function SendMoneyPage() {
  return (
    <>
      <PageHero title={mt("sendMoney.title")} lead={mt("sendMoney.lead")} image={MEDIA.senderBridge} />
      <div className="mkt-container mkt-page-body">
        <QuoteCalculator />
        <Block id="need-title" title={mt("sendMoney.need.title")}>
          <BulletList items={[mt("sendMoney.need.account"), mt("sendMoney.need.recipient"), mt("sendMoney.need.funds"), mt("sendMoney.need.checks")]} />
        </Block>
        <Block id="timing-title" title={mt("sendMoney.timing.title")}>
          <p>{mt("sendMoney.timing.body")}</p>
          <Placeholder text={mt("sendMoney.timing.placeholder")} />
        </Block>
        <Block id="faq-title" title={mt("sendMoney.faq.title")}>
          <Faq items={FAQ_SENDING} />
          <p><TextLink href="/pricing">{mt("sendMoney.pricingLink")}</TextLink></p>
        </Block>
      </div>
    </>
  );
}
