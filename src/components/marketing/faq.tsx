import { mt, type MarketingKey } from "@/messages/marketing.en";

export type FaqItem = { q: MarketingKey; a: MarketingKey };

export const FAQ_ACCOUNT: FaqItem[] = [
  { q: "faq.signUp.q", a: "faq.signUp.a" },
  { q: "faq.logIn.q", a: "faq.logIn.a" },
  { q: "faq.currencies.q", a: "faq.currencies.a" },
  { q: "faq.addMoney.q", a: "faq.addMoney.a" },
];

export const FAQ_SENDING: FaqItem[] = [
  { q: "faq.howToSend.q", a: "faq.howToSend.a" },
  { q: "faq.recipient.q", a: "faq.recipient.a" },
  { q: "faq.cancel.q", a: "faq.cancel.a" },
  { q: "faq.arrival.q", a: "faq.arrival.a" },
  { q: "faq.which.q", a: "faq.which.a" },
  { q: "faq.reference.q", a: "faq.reference.a" },
];

export const FAQ_FEES: FaqItem[] = [
  { q: "faq.cost.q", a: "faq.cost.a" },
  { q: "faq.rate.q", a: "faq.rate.a" },
];

export const FAQ_SECURITY: FaqItem[] = [
  { q: "faq.code.q", a: "faq.code.a" },
  { q: "faq.scammed.q", a: "faq.scammed.a" },
];

/** Questions and answers using native details and summary, so they work without JavaScript. */
export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className="mkt-faq">
      {items.map((item) => (
        <details key={item.q} className="mkt-faq__item">
          <summary className="mkt-faq__q">{mt(item.q)}</summary>
          <p className="mkt-faq__a">{mt(item.a)}</p>
        </details>
      ))}
    </div>
  );
}
