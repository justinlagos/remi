import type { Metadata } from "next";
import { Block, BulletList, PageHero } from "@/components/marketing/page-parts";
import { Placeholder } from "@/components/marketing/placeholder";
import { pageMetadata } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";

export const metadata: Metadata = pageMetadata({ path: "/security", title: mt("security.meta.title"), description: mt("security.meta.description") });

export default function SecurityPage() {
  return (
    <>
      <PageHero title={mt("security.title")} lead={mt("security.lead")} symbol="midnight" />
      <div className="mkt-container mkt-page-body">
        <Block id="account-title" title={mt("security.account.title")}>
          <BulletList items={[
            mt("security.account.password"), mt("security.account.codes"), mt("security.account.contact"),
            mt("security.account.shared"), mt("security.account.updates"),
          ]} />
        </Block>
        <Block id="scams-title" title={mt("security.scams.title")}>
          <p>{mt("security.scams.lead")}</p>
          <BulletList items={[
            mt("security.scams.safeAccount"), mt("security.scams.pressure"), mt("security.scams.impersonation"),
            mt("security.scams.upfront"), mt("security.scams.online"), mt("security.scams.invoice"),
          ]} />
        </Block>
        <Block id="act-title" title={mt("security.act.title")}>
          <BulletList items={[mt("security.act.stop"), mt("security.act.verify"), mt("security.act.report")]} />
          <Placeholder text={mt("security.act.placeholder")} />
        </Block>
        <Block id="protection-title" title={mt("security.protection.title")}>
          <Placeholder text={mt("security.protection.placeholder")} />
        </Block>
      </div>
    </>
  );
}
