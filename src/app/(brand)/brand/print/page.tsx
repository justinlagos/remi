import type { Metadata } from "next";
import { Deck } from "@/components/brand/deck";
import { brandEn } from "@/messages/brand.en";

export const dynamic = "force-static";

/** The brand standards as 16:9 slides, 1920 by 1080 px a page. Source of the PDF; see scripts/brand-pdf.mjs. */
export const metadata: Metadata = {
  title: { absolute: brandEn.meta.printTitle },
  description: brandEn.meta.description,
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Deck />;
}
