import type { Metadata } from "next";
import { TextLink } from "@/components/marketing/cta-link";
import { MEDIA } from "@/components/marketing/media";
import { Block, PageBody, PageHero } from "@/components/marketing/page-parts";
import { Placeholder } from "@/components/marketing/placeholder";
import { pageMetadata } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";

export const metadata: Metadata = pageMetadata({ path: "/about", title: mt("about.meta.title"), description: mt("about.meta.description") });

export default function AboutPage() {
  return (
    <>
      <PageHero title={mt("about.title")} lead={mt("about.lead")} image={MEDIA.recipientVeranda} copy="end" />
      <PageBody>
        <Block id="company-title" title={mt("footer.company")}>
          <Placeholder text={mt("about.placeholder")} />
          <p><TextLink href="/help">{mt("about.help")}</TextLink></p>
        </Block>
      </PageBody>
    </>
  );
}
