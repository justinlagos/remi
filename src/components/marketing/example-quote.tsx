"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type Quote } from "@/lib/api";
import { useQuery, type QueryState } from "@/lib/use-query";
import { mt } from "@/messages/marketing.en";
import { targetsOf } from "./site-nav";

/**
 * The quote calculator's state: what is typed, the two currencies, the currency list and the
 * quote from api.createQuote. Every figure shown comes from the quote; nothing here computes a
 * fee, a rate or an amount. The default pair and amount are listed in docs/CONTENT-TODO.md.
 */
export const EXAMPLE_QUOTE_REQUEST = { sourceCurrency: "GBP", targetCurrency: "NGN", sourceAmount: 100 } as const;

export type QuoteState = ReturnType<typeof useQuoteState>;

/** How long typing must pause before a new quote is asked for. */
const TYPING_PAUSE_MS = 300;

export function useQuoteState() {
  const corridors = useQuery(() => api.getCorridors(), []);
  const [amount, setAmount] = useState(EXAMPLE_QUOTE_REQUEST.sourceAmount.toFixed(2));
  const [source, setSourceCode] = useState<string>(EXAMPLE_QUOTE_REQUEST.sourceCurrency);
  const [target, setTarget] = useState<string>(EXAMPLE_QUOTE_REQUEST.targetCurrency);
  // The amount the quote is asked for: what is typed, once typing pauses. A swap sets it at once.
  const [debounced, setDebounced] = useState(amount);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(amount), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [amount]);
  const value = Number(debounced);
  const quote = useQuery(
    () => (value > 0 ? api.createQuote({ sourceCurrency: source, targetCurrency: target, sourceAmount: value }) : Promise.resolve(null)),
    [value, source, target],
  );
  // Compared as numbers: "250" settling to "250.00" is the same amount and needs no new quote.
  const pending = quote.loading || Number(debounced) !== Number(amount) || (debounced === "") !== (amount === "");
  const current: Quote | null = quote.error ? null : quote.data ?? null;
  const status = pending ? mt("calc.loading") : quote.error ? quote.error.message : !current ? mt("calc.empty") : "";

  // The pickers only offer pairs the backend sends: sources, then the targets of the chosen source.
  const list = corridors.data;
  const targetsFrom = (code: string) => list?.filter((corridor) => corridor.sourceCurrency === code).map((corridor) => corridor.targetCurrency);
  const sources = list ? [...new Set(list.map((corridor) => corridor.sourceCurrency))] : undefined;
  const targets = targetsFrom(source);
  /** Every currency money can be sent to, for the "Where you can send" lists. */
  const currencies: QueryState<string[]> = { data: list ? targetsOf(list) : undefined, error: corridors.error, loading: corridors.loading, reload: corridors.reload };
  const canSwap = Boolean(list?.some((corridor) => corridor.sourceCurrency === target && corridor.targetCurrency === source));

  /** A new sending currency keeps the target if it is still offered, otherwise takes the first one. */
  const setSource = (code: string) => {
    setSourceCode(code);
    const allowed = targetsFrom(code);
    if (allowed?.length && !allowed.includes(target)) setTarget(allowed[0]!);
  };

  /**
   * The two currencies trade places and a new quote is asked for, where the backend sends that way
   * too. The amount sent becomes what the recipient was getting on the quote shown (the backend's
   * figure, not one worked out here), so the reverse quote is for a comparable sum.
   */
  const swap = () => {
    if (!canSwap) return;
    const received = current && current.sourceCurrency === source && current.targetCurrency === target ? current.targetAmount : null;
    setSourceCode(target);
    setTarget(source);
    if (received && received > 0) {
      setAmount(received.toFixed(2));
      setDebounced(received.toFixed(2));
    }
  };

  /** Chooses the currency to send to (from the page address), and a currency that can be sent to it. */
  const chooseTarget = (code: string) => {
    const from = list?.some((corridor) => corridor.sourceCurrency === source && corridor.targetCurrency === code)
      ? source : list?.find((corridor) => corridor.targetCurrency === code)?.sourceCurrency;
    if (!from) return;
    setSourceCode(from);
    setTarget(code);
  };

  return { currencies, sources, targets, amount, setAmount, source, setSource, target, setTarget, quote, pending, current, status, swap, canSwap, chooseTarget };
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
