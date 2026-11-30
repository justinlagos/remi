import type { Metadata } from "next";
import { ExampleQuoteProvider } from "@/components/marketing/example-quote";
import { Hero } from "@/components/marketing/hero";
import { CalculatorScene, Closing, People, Products, Safety } from "@/components/marketing/landing-sections";
import { ProductStory } from "@/components/marketing/product-story";
import { pageMetadata } from "@/lib/marketing-site";
import { mt } from "@/messages/marketing.en";

export const metadata: Metadata = pageMetadata({ path: "/", title: mt("home.meta.title"), description: mt("home.meta.description") });

/**
 * The landing page, one idea per scene: the promise (hero), how it works (pinned product story),
 * try it (calculator), who it is for (people), what else (products), staying safe, and the close.
 */
export default function LandingPage() {
  return (
    <ExampleQuoteProvider>
      <Hero />
      <ProductStory />
      <CalculatorScene />
      <People />
      <Products />
      <Safety />
      <Closing />
    </ExampleQuoteProvider>
  );
}
