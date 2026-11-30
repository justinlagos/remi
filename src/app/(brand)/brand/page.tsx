import type { Metadata } from "next";
import { BrandPage } from "@/components/brand/brand-page";
import { brandEn } from "@/messages/brand.en";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: brandEn.meta.title,
  description: brandEn.meta.description,
  alternates: { canonical: "/brand" },
};

export default function Page() {
  return <BrandPage />;
}
