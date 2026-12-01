import type { Metadata } from "next";
import { ExampleQuoteProvider } from "@/components/marketing/example-quote";
import { Hero } from "@/components/marketing/hero";
import { Closing, Corridors, HelpTeaser, ProductTiles, QuoteAnatomy, Safety } from "@/components/marketing/landing-sections";
import { MeetRemi } from "@/components/marketing/meet-remi";
import { ProductStory } from "@/components/marketing/product-story";
import { pageMetadata } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";

export const metadata: Metadata = pageMetadata({ path: "/", title: mt("home.meta.title"), description: mt("home.meta.description") });

/**
 * The landing page, about nine screens at 1440: the promise with a live quote (hero), Remi the AI
 * assistant in a short conversation (Meet Remi), what Remi does (tiles), how sending works (pinned story), every number on the quote (anatomy), where you
 * can send and who it is for (corridors and the UK to Nigeria band), staying safe, top questions,
 * and the close. One calculator: the hero's, whose quote every other scene reads.
 */
export default function LandingPage() {
  return (
    <ExampleQuoteProvider>
      <Hero />
      <MeetRemi />
      <ProductTiles />
      <ProductStory />
      <QuoteAnatomy />
      <Corridors />
      <Safety />
      <HelpTeaser />
      <Closing />
    </ExampleQuoteProvider>
  );
}
