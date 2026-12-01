"use client";

import type { AgentCard } from "@/lib/api";
import { ActivityCard } from "./activity-card";
import { ClarifyCard } from "./clarify-card";
import { HandoffCard } from "./handoff-card";
import { PaymentSlipCard } from "./payment-slip-card";
import { RateQuoteCard } from "./rate-quote-card";
import { ReceiptCard } from "./receipt-card";
import { RecipientPickerCard } from "./recipient-picker-card";
import { StatusTimelineCard } from "./status-timeline-card";

/**
 * One component per card kind. Each loads its figures from the platform by id; nothing on a
 * card comes from Remi's text. `answer` is the user's next message, for cards that ask.
 */
export function CardView({ card, answer, latest, streaming }: { card: AgentCard; answer: string | null; latest: boolean; streaming: boolean }) {
  switch (card.kind) {
    case "PAYMENT_SLIP": return <PaymentSlipCard intentId={card.intentId} latest={latest} />;
    case "CLARIFY": return <ClarifyCard question={card.question} options={card.options} answer={streaming ? null : answer} />;
    case "RECIPIENT_PICKER": return <RecipientPickerCard recipientIds={card.recipientIds} allowAdd={card.allowAdd} answer={streaming ? null : answer} />;
    case "RATE_QUOTE": return <RateQuoteCard quoteId={card.quoteId} answer={streaming ? null : answer} />;
    case "STATUS_TIMELINE": return <StatusTimelineCard transferId={card.transferId} />;
    case "RECEIPT": return <ReceiptCard transferId={card.transferId} />;
    case "ACTIVITY": return <ActivityCard activityIds={card.activityIds} />;
    case "HANDOFF": return <HandoffCard card={card} />;
  }
}
