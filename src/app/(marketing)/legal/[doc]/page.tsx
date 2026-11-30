import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Block, PageBody, PageHero } from "@/components/marketing/page-parts";
import { Placeholder } from "@/components/marketing/placeholder";
import { LEGAL_DOCS, pageMetadata, type LegalDoc } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";

/**
 * Terms, privacy, cookies and complaints. Placeholders only: the client's legal team
 * supplies this text. Do not write legal content here.
 */
type Props = { params: Promise<{ doc: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return LEGAL_DOCS.map((doc) => ({ doc }));
}

function asDoc(doc: string): LegalDoc {
  if (!(LEGAL_DOCS as readonly string[]).includes(doc)) notFound();
  return doc as LegalDoc;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = asDoc((await params).doc);
  const title = mt(`legal.${doc}`);
  return pageMetadata({ path: `/legal/${doc}`, title, description: mt("legalPage.meta.description", { document: mt(`legalDoc.${doc}`) }) });
}

export default async function LegalPage({ params }: Props) {
  const doc = asDoc((await params).doc);
  const title = mt(`legal.${doc}`);
  return (
    <>
      <PageHero title={title} lead={mt("legalPage.lead")} symbol="lilac" />
      <PageBody>
        <Block id="legal-title" title={mt("footer.legal")}>
          <Placeholder text={mt("legalPage.placeholder", { document: mt(`legalDoc.${doc}`) })} />
        </Block>
      </PageBody>
    </>
  );
}
