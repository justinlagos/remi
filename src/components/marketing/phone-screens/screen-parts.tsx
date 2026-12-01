import type { ReactNode } from "react";
import { Icon } from "@/components/ui";
import type { Quote } from "@/lib/api";
import { formatMoney, formatRate, initials } from "@/lib/format";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";

/**
 * Building blocks for the example phone screens. They draw the restyled Remi app at a fixed
 * 360 by 780 design size: white canvas, Midnight type, violet primary action, pill buttons and
 * 16 px cards, all from tokens. They are pictures of the app, not the app: nothing is focusable.
 */

export const SEND_STEPS = ["send.step.recipient", "send.step.amount", "pay.send.step.pay", "send.step.review", "pay.send.step.status"] as const;

export function Screen({ children, tone = "canvas" }: { children: ReactNode; tone?: "canvas" | "neutral" }) {
  return <div className="mkt-scr" data-tone={tone}>{children}</div>;
}

/** The send flow's top bar: back, the five-step stepper, close. */
export function FlowBar({ step }: { step: number }) {
  return (
    <div className="mkt-scr__bar">
      <span className="mkt-scr__icon"><Icon name={step > 0 ? "back" : "close"} /></span>
      <ol className="mkt-scr__stepper">
        {SEND_STEPS.map((key, index) => (
          <li key={key} data-state={index < step ? "done" : index === step ? "current" : "todo"}><span className="sr-only">{t(key)}</span></li>
        ))}
      </ol>
      <span className="mkt-scr__icon"><Icon name="close" /></span>
    </div>
  );
}

export function ScreenAvatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return <span className="mkt-scr__avatar" data-size={size}>{initials(name)}</span>;
}

export function ScreenTitle({ children, align = "start" }: { children: ReactNode; align?: "start" | "center" }) {
  return <p className="mkt-scr__title" data-align={align}>{children}</p>;
}

/** A figure from the quote, or a quiet bar while it loads or if it did not load. */
export function Figure({ value, width = "8ch" }: { value: string | null; width?: string }) {
  return value ? <span className="mkt-scr__figure">{value}</span> : <span className="mkt-scr__skeleton" style={{ width }} />;
}

export type ScreenRow = { label: string; value: string | null; note?: string; variant?: "sub" | "total" };

/** Label and value rows, like the app's summary lists. "sub" rows are fee parts, "total" is emphasised. */
export function Rows({ rows }: { rows: ScreenRow[] }) {
  return (
    <div className="mkt-scr__rows">
      {rows.map((row) => (
        <div key={row.label} className="mkt-scr__row" data-variant={row.variant}>
          <span>{row.label}</span>
          <span className="mkt-scr__row-end">
            <Figure value={row.value} />
            {row.note && <span className="mkt-scr__row-note">{row.note}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

export function PillButton({ children, variant = "primary" }: { children: ReactNode; variant?: "primary" | "secondary" }) {
  return <span className="mkt-scr__button" data-variant={variant}>{children}</span>;
}

/** Text versions of a quote's figures, or null for each while there is no quote. */
export function quoteFigures(quote: Quote | null) {
  if (!quote) return { send: null, gets: null, fee: null, rate: null, arrival: null, feeItems: [] as { label: string; value: string }[] };
  return {
    feeItems: quote.fee.items.map((item) => ({ label: item.label, value: formatMoney({ amount: item.amount, currency: quote.sourceCurrency }) })),
    send: formatMoney({ amount: quote.sourceAmount, currency: quote.sourceCurrency }),
    gets: formatMoney({ amount: quote.targetAmount, currency: quote.targetCurrency }),
    fee: formatMoney({ amount: quote.fee.total, currency: quote.sourceCurrency }),
    rate: mt("calc.rateValue", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency }),
    arrival: quote.deliveryEstimate,
  };
}
