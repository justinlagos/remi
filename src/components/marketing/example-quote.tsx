"use client";

import { createContext, useContext, type ReactNode } from "react";
import { api, type Quote } from "@/lib/api";
import { useQuery } from "@/lib/use-query";

/**
 * The landing page's example quote: one call to api.createQuote for the default pair, shared by
 * the hero chips and the phone screens in the product story. Every figure they show comes from
 * this quote; nothing on the page computes a fee, a rate or an amount.
 * The default pair and amount match the calculator and are listed in docs/CONTENT-TODO.md.
 */
export const EXAMPLE_QUOTE_REQUEST = { sourceCurrency: "GBP", targetCurrency: "NGN", sourceAmount: 100 } as const;

export type ExampleQuoteState = { quote: Quote | null; loading: boolean; failed: boolean };

const ExampleQuoteContext = createContext<ExampleQuoteState>({ quote: null, loading: true, failed: false });

export function ExampleQuoteProvider({ children }: { children: ReactNode }) {
  const query = useQuery(() => api.createQuote(EXAMPLE_QUOTE_REQUEST), []);
  const value: ExampleQuoteState = { quote: query.error ? null : query.data ?? null, loading: query.loading, failed: Boolean(query.error) };
  return <ExampleQuoteContext.Provider value={value}>{children}</ExampleQuoteContext.Provider>;
}

export function useExampleQuote(): ExampleQuoteState {
  return useContext(ExampleQuoteContext);
}
