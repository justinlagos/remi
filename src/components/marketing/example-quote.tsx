"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { api, type Quote } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/use-query";
import { mt } from "@/messages/marketing.en";

/**
 * The quote calculator's state: what is typed, the two currencies, the currency list and the
 * quote from api.createQuote. Every figure shown comes from the quote; nothing here computes a
 * fee, a rate or an amount. The default pair and amount are listed in docs/CONTENT-TODO.md.
 */
export const EXAMPLE_QUOTE_REQUEST = { sourceCurrency: "GBP", targetCurrency: "NGN", sourceAmount: 100 } as const;

export type QuoteState = ReturnType<typeof useQuoteState>;

export function useQuoteState() {
  const currencies = useQuery(() => api.getCurrencies(), []);
  const [amount, setAmount] = useState(EXAMPLE_QUOTE_REQUEST.sourceAmount.toFixed(2));
  const [source, setSource] = useState<string>(EXAMPLE_QUOTE_REQUEST.sourceCurrency);
  const [target, setTarget] = useState<string>(EXAMPLE_QUOTE_REQUEST.targetCurrency);
  const debounced = useDebounced(amount);
  const value = Number(debounced);
  const quote = useQuery(
    () => (value > 0 ? api.createQuote({ sourceCurrency: source, targetCurrency: target, sourceAmount: value }) : Promise.resolve(null)),
    [value, source, target],
  );
  // Compared as numbers: "250" settling to "250.00" is the same amount and needs no new quote.
  const pending = quote.loading || Number(debounced) !== Number(amount) || (debounced === "") !== (amount === "");
  const current: Quote | null = quote.error ? null : quote.data ?? null;
  const status = pending ? mt("calc.loading") : quote.error ? quote.error.message : !current ? mt("calc.empty") : "";
  return { currencies, amount, setAmount, source, setSource, target, setTarget, quote, pending, current, status };
}

const LandingQuoteContext = createContext<QuoteState | null>(null);

/**
 * The landing page has one calculator (the hero's quote card). Its state lives here, so the
 * product story's phone screens and the quote anatomy show the same quote the visitor is
 * looking at, not a second one.
 */
export function ExampleQuoteProvider({ children }: { children: ReactNode }) {
  const state = useQuoteState();
  return <LandingQuoteContext.Provider value={state}>{children}</LandingQuoteContext.Provider>;
}

/** The landing page's calculator state, or null outside the landing page. */
export function useLandingQuote(): QuoteState | null {
  return useContext(LandingQuoteContext);
}

export type ExampleQuoteState = { quote: Quote | null; loading: boolean; failed: boolean };

/** The current quote, for the example phone screens. */
export function useExampleQuote(): ExampleQuoteState {
  const state = useContext(LandingQuoteContext);
  if (!state) return { quote: null, loading: true, failed: false };
  return { quote: state.current, loading: state.pending, failed: Boolean(state.quote.error) };
}
