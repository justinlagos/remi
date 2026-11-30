import type { Metadata } from "next";
import { Faq, FAQ_ACCOUNT, FAQ_FEES, FAQ_SECURITY, FAQ_SENDING, type FaqItem } from "@/components/marketing/faq";
import { MEDIA } from "@/components/marketing/media";
import { Block, PageHero } from "@/components/marketing/page-parts";
import { Placeholder } from "@/components/marketing/placeholder";
import { pageMetadata } from "@/lib/marketing-site";
import { mt, type MarketingKey } from "@/messages/marketing.en";

export const metadata: Metadata = pageMetadata({ path: "/help", title: mt("help.meta.title"), description: mt("help.meta.description") });

const TOPICS: { id: string; title: MarketingKey; items: FaqItem[] }[] = [
  { id: "topic-account", title: "help.topic.account", items: FAQ_ACCOUNT },
  { id: "topic-sending", title: "help.topic.sending", items: FAQ_SENDING },
  { id: "topic-fees", title: "help.topic.fees", items: FAQ_FEES },
  { id: "topic-security", title: "help.topic.security", items: FAQ_SECURITY },
];

export default function HelpPage() {
  return (
    <>
      <PageHero title={mt("help.title")} lead={mt("help.lead")} image={MEDIA.senderKitchenEvening} />
      <div className="mkt-container mkt-page-body">
        {TOPICS.map((topic) => (
          <Block key={topic.id} id={topic.id} title={mt(topic.title)}>
            <Faq items={topic.items} />
          </Block>
        ))}
        <Block id="contact-title" title={mt("help.contact.title")}>
          <Placeholder text={mt("help.contact.placeholder")} />
        </Block>
      </div>
    </>
  );
}
