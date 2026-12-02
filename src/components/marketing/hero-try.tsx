"use client";

import { useEffect, useState } from "react";
import { LogoSymbol } from "@/components/logo";
import { SimulatedBadge } from "@/components/pay/simulated-badge";
import { SegmentedControl } from "@/components/primitives/segmented-control";
import { useStill } from "@/components/primitives/motion";
import { Button } from "@/components/ui";
import { formatMoney, formatRate } from "@/lib/format";
import { mt, type MarketingKey } from "@/messages/marketing.en";
import { CtaLink } from "./cta-link";
import { useLandingQuote, type QuoteState } from "./example-quote";
import { EXAMPLE_RECIPIENT, EXAMPLE_RECIPIENTS } from "./phone-screens/example-data";
import { HeroQuote } from "./quote-calculator";

type Mode = "ask" | "calculator";
type PromptId = "send" | "convert" | "ghana" | "track";

/**
 * What each example asks of the page's one quote. A prompt that needs figures sets the shared
 * calculator (amount and currencies) and Remi's reply reads the quote the backend returns, so the
 * calculator, the quote anatomy and the story screens all show the same numbers. Tracking needs
 * no quote: a visitor has no transfer, so Remi shows what one looks like, marked as an example.
 */
const PROMPTS: { id: PromptId; text: MarketingKey; ask?: { amount: string; source: string; target: string } }[] = [
  { id: "send", text: "home.ask.prompt.send", ask: { amount: "100.00", source: "GBP", target: "NGN" } },
  { id: "convert", text: "home.ask.prompt.convert", ask: { amount: "200.00", source: "GBP", target: "NGN" } },
  { id: "ghana", text: "home.ask.prompt.ghana", ask: { amount: "100.00", source: "GBP", target: "GHS" } },
  { id: "track", text: "home.ask.prompt.track" },
];

/** The example recipient called Mum: Bisi Example in the example data. */
const MUM = EXAMPLE_RECIPIENTS[2]!;

/**
 * How long Remi "types" before a reply, so the answer reads as an answer. Short enough that the
 * reply lands inside the half second after the tap that layout shift rules allow. None with
 * reduced motion.
 */
const THINK_MS = 350;

/**
 * The hero's card: Remi first, the calculator one tap away. "Ask Remi" plays a real exchange for
 * an example question: the visitor's words, then Remi's reply with a structured card (a payment
 * slip, a converted amount, today's rate or a transfer's progress). Every figure is the
 * backend's quote; names are invented and say so. Nothing here can send money or reach an
 * account: the only way on is to open one.
 */
export function HeroTry() {
  const [mode, setMode] = useState<Mode>("ask");
  return (
    <div className="mkt-try">
      <SegmentedControl label={mt("home.try.label")} value={mode} onValueChange={setMode} className="mkt-try__switch"
        options={[{ value: "ask", label: mt("home.try.ask") }, { value: "calculator", label: mt("home.try.calculator") }]} />
      {mode === "ask" ? <AskRemi /> : <HeroQuote />}
    </div>
  );
}

function AskRemi() {
  const state = useLandingQuote();
  if (!state) throw new Error("AskRemi needs ExampleQuoteProvider");
  const still = useStill();
  const [asked, setAsked] = useState<PromptId | null>(null);
  const [thinking, setThinking] = useState(false);
  useEffect(() => {
    if (!thinking) return;
    const timer = setTimeout(() => setThinking(false), still ? 0 : THINK_MS);
    return () => clearTimeout(timer);
  }, [thinking, still]);

  function ask(prompt: (typeof PROMPTS)[number]) {
    if (prompt.ask) {
      state!.setSource(prompt.ask.source);
      state!.setTarget(prompt.ask.target);
      state!.setAmount(prompt.ask.amount);
    }
    setAsked(prompt.id);
    setThinking(true);
  }
  const prompt = PROMPTS.find((item) => item.id === asked);

  return (
    <section className="mkt-ask" aria-labelledby="ask-title">
      <div className="mkt-ask__head">
        <h2 id="ask-title" className="sr-only">{mt("home.ask.title")}</h2>
        <p className="mkt-ask__who" aria-hidden="true">
          <span className="mkt-ask__mark"><LogoSymbol size={16} colour="white" decorative /></span>
          <span><strong>Remi</strong><span className="mkt-ask__status">{mt("home.remi.demo.status")}</span></span>
        </p>
        <SimulatedBadge />
      </div>
      <div className="mkt-ask__chat" role="log">
        {!prompt ? (
          <p className="mkt-ask__bubble mkt-ask__bubble--remi"><span className="sr-only">{mt("home.remi.demo.remiLabel")} </span>{mt("home.ask.hello")}</p>
        ) : (
          <>
            <p className="mkt-ask__bubble mkt-ask__bubble--you"><span className="sr-only">{mt("home.remi.demo.youLabel")} </span>{mt(prompt.text)}</p>
            {thinking ? (
              <span className="mkt-ask__typing" role="status" aria-label={mt("home.ask.thinking")}><i /><i /><i /></span>
            ) : (
              <Reply id={prompt.id} state={state} />
            )}
          </>
        )}
      </div>
      <div className="mkt-ask__prompts" role="group" aria-label={mt(prompt ? "home.ask.again" : "home.ask.prompts")}>
        {PROMPTS.filter((item) => item.id !== asked).map((item) => (
          <button key={item.id} type="button" className="mkt-ask__prompt" onClick={() => ask(item)}>{mt(item.text)}</button>
        ))}
      </div>
      <p className="mkt-ask__note">{mt("home.ask.note")}</p>
    </section>
  );
}

function Reply({ id, state }: { id: PromptId; state: QuoteState }) {
  const name = EXAMPLE_RECIPIENT.name.split(" ")[0]!;
  if (id === "track") {
    return (
      <div className="mkt-ask__reply">
        <p className="mkt-ask__bubble mkt-ask__bubble--remi"><span className="sr-only">{mt("home.remi.demo.remiLabel")} </span>{mt("home.ask.reply.track")}</p>
        <div className="mkt-ask__card">
          <p className="mkt-ask__card-title">{mt("home.ask.track.title", { name })}</p>
          <ol className="mkt-ask__steps">
            <li data-state="done">{mt("home.ask.track.paid")}</li>
            <li data-state="done">{mt("home.ask.track.converted")}</li>
            <li data-state="now" aria-current="step">{mt("home.ask.track.payout", { name })}</li>
            <li>{mt("home.ask.track.done", { name })}</li>
          </ol>
        </div>
        <p><CtaLink href="/register" arrow>{mt("home.ask.cta")}</CtaLink></p>
      </div>
    );
  }
  const { current, pending, quote: request } = state;
  if (request.error) {
    return (
      <div className="mkt-ask__reply" role="alert">
        <p className="mkt-ask__bubble mkt-ask__bubble--remi">{mt("home.ask.failed")}</p>
        <div><Button variant="neutral" size="sm" onClick={request.reload}>{mt("home.ask.retry")}</Button></div>
      </div>
    );
  }
  // The reply keeps its shape while the quote arrives: only the figures fill in, so nothing moves.
  const quote = pending ? null : current;
  const figure = (value: string | null, width: string) => value ?? <span className="skeleton mkt-ask__figure-skeleton" style={{ inlineSize: width }} />;
  const send = quote ? formatMoney({ amount: quote.sourceAmount, currency: quote.sourceCurrency }) : null;
  const gets = quote ? formatMoney({ amount: quote.targetAmount, currency: quote.targetCurrency }) : null;
  const fee = quote ? formatMoney({ amount: quote.fee.total, currency: quote.sourceCurrency }) : null;
  const rate = quote ? mt("calc.rateValue", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency }) : null;
  const text: Record<Exclude<PromptId, "track">, string | null> = {
    send: mt("home.ask.reply.send"),
    convert: send && gets && fee ? mt("home.ask.reply.convert", { send, gets, fee }) : null,
    ghana: rate ? mt("home.ask.reply.rate", { rate }) : null,
  };
  return (
    <div className="mkt-ask__reply">
      <p className="mkt-ask__bubble mkt-ask__bubble--remi"><span className="sr-only">{mt("home.remi.demo.remiLabel")} </span>{text[id] ?? figure(null, "14rem")}</p>
      <div className="mkt-ask__card" aria-busy={!quote || undefined}>
        {id === "send" && <p className="mkt-ask__card-title">{mt("home.ask.slip.title", { name: mt("home.ask.slip.mum") })}</p>}
        <dl className="mkt-ask__figures">
          {id === "send" && <div className="mkt-ask__to"><dt>{mt("home.ask.slip.to")}</dt><dd>{mt("home.ask.slip.account", { bank: MUM.bankName, ending: MUM.accountEnding })}</dd></div>}
          <div><dt>{mt("home.remi.demo.send")}</dt><dd>{figure(send, "6rem")}</dd></div>
          <div><dt>{mt("home.remi.demo.fee")}</dt><dd>{figure(fee, "4rem")}</dd></div>
          <div><dt>{mt("home.remi.demo.rate")}</dt><dd>{figure(rate, "8rem")}</dd></div>
          <div className="mkt-ask__gets"><dt>{id === "send" ? mt("home.remi.demo.gets", { name: mt("home.ask.slip.mum") }) : mt("home.ask.gets")}</dt><dd>{figure(gets, "8rem")}</dd></div>
          <div><dt>{mt("calc.arrival")}</dt><dd>{figure(quote?.deliveryEstimate ?? null, "6rem")}</dd></div>
        </dl>
        {id === "send" && <p className="mkt-ask__pin">{mt("home.ask.slip.pin")}</p>}
      </div>
      <p><CtaLink href="/register" arrow>{mt("home.ask.cta")}</CtaLink></p>
    </div>
  );
}
