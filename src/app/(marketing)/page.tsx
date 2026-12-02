import type { Metadata } from "next";
import { ExampleQuoteProvider } from "@/components/marketing/example-quote";
import { Hero } from "@/components/marketing/hero";
import { Closing, Corridors, HelpTeaser, QuoteAnatomy, Safety } from "@/components/marketing/landing-sections";
import { ProductStory } from "@/components/marketing/product-story";
import { pageMetadata } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";

export const metadata: Metadata = pageMetadata({ path: "/", title: mt("home.meta.title"), description: mt("home.meta.description") });

/**
 * The landing page, in the order a visitor decides: interest (the hero, where Remi answers an
 * example question), understanding (how sending works, four steps), trust (every number on the
 * quote, where you can send and who it is for, staying safe), then action (top questions and the
 * close). Each idea is said once. One quote: the hero's, which every other scene reads.
 */
export default function LandingPage() {
  return (
    <ExampleQuoteProvider>
      <Hero />
      <ProductStory />
      <QuoteAnatomy />
      <Corridors />
      <Safety />
      <HelpTeaser />
      <Closing />
    </ExampleQuoteProvider>
  );
}
