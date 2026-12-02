"use client";

import { ChangingValue } from "@/components/primitives/changing-value";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Notice } from "@/components/form";
import { Avatar, Button, ButtonLink, Icon } from "@/components/ui";
import type { PaymentIntent, Recipient } from "@/lib/api";
import { formatMoney, formatRate, formatTime } from "@/lib/format";
import { t } from "@/messages/en";
import { useDetourHref } from "./return-here";
import { useCountdown } from "./use-countdown";

export type PaymentSlipProps = {
  intent: PaymentIntent;
  /** Opens the confirm sheet. Left out, there is no Confirm action. */
  onConfirm?: () => void;
  /** Goes back to change the amount, recipient or payment method. */
  onEdit?: () => void;
  /** Asks for a new quote once this one has expired (refreshPaymentIntent). */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** h2 on a screen, h3 inside a Remi conversation. */
  headingLevel?: 2 | 3;
};

/** "Sample Bank ending 4821", or the mobile money network and number ending. */
export function destinationText(recipient: Recipient): string {
  return t("pay.slip.destination", { bank: recipient.bankName, ending: recipient.accountEnding });
}

/** "Ada" from "Ada Example": the slip says who gets the money the way a person would. */
const firstWord = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export const rateText = (quote: PaymentIntent["quote"]) =>
  t("pay.slip.rateValue", { source: quote.sourceCurrency, rate: formatRate(quote.rate), target: quote.targetCurrency });

function Row({ label, children, variant }: { label: string; children: ReactNode; variant?: "sub" | "total" | "gets" }) {
  return (
    <div className={variant ? `row row--${variant}` : "row"}>
      <dt>{label}</dt>
      <dd className="row__value">{children}</dd>
    </div>
  );
}

/**
 * The payment slip: everything about one payment intent that the user agrees to, every figure
 * from the backend. The quote is locked until `quote.expiresAt`, counted down here; once it runs
 * out the figures are struck through and the only action is a new quote. When the user's tier
 * does not allow the payment, the backend's message and an upgrade replace Confirm.
 * Used by the classic send flow and by Remi's PAYMENT_SLIP card.
 */
export function PaymentSlip({ intent, onConfirm, onEdit, onRefresh, refreshing, headingLevel = 2 }: PaymentSlipProps) {
  const titleId = useId();
  const { quote, recipient } = intent;
  const countdown = useCountdown(quote.expiresAt);
  const open = intent.status === "OPEN" && !countdown.expired;
  const expired = intent.status === "EXPIRED" || (intent.status === "OPEN" && countdown.expired);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const source = (amount: number) => formatMoney({ amount, currency: quote.sourceCurrency });
  const kycHref = useDetourHref("/onboarding/kyc", intent.id);
  const upgrade = !intent.limit.allowed && intent.limit.tierNeeded && intent.limit.reason !== "KYC_IN_REVIEW";

  return (
    <article className="pay-slip" aria-labelledby={titleId} data-state={expired ? "EXPIRED" : intent.status}>
      <header className="pay-slip__head">
        <Heading id={titleId} className="pay-slip__title">{t("pay.slip.title")}</Heading>
        {open && (
          <p className="pay-slip__lock">
            <Icon name="lock" size={16} />
            <span aria-hidden="true">{countdown.ready ? t("pay.slip.locked", { time: countdown.text }) : t("pay.slip.lockedUntil", { time: formatTime(quote.expiresAt) })}</span>
            <span className="sr-only">{t("pay.slip.lockedUntil", { time: formatTime(quote.expiresAt) })}</span>
          </p>
        )}
      </header>

      {/* Who first, then the money in the order it moves: what you send, the fees, the rate, what they get. */}
      <div className="pay-slip__to">
        <Avatar name={recipient.name} accent />
        <p className="pay-slip__who">
          <span className="pay-slip__name">{t("pay.slip.toName", { name: recipient.name })}</span>
          <span className="pay-slip__account">{t(`pay.payout.${recipient.payoutType}`)} · {destinationText(recipient)}</span>
        </p>
      </div>
      <div className="pay-slip__figures" data-expired={expired || undefined}>
        <dl className="rows">
          {/* A new quote (after expiry or a change) marks the figures that moved. */}
          <Row label={t("pay.slip.send")}><ChangingValue value={source(quote.sourceAmount)} /></Row>
          <Row label={t("pay.slip.fees")}><ChangingValue value={source(quote.fee.total)} /></Row>
          {quote.fee.items.map((item) => <Row key={item.label} variant="sub" label={item.label}>{source(item.amount)}</Row>)}
          <Row label={t("pay.slip.rate")}><ChangingValue value={rateText(quote)} /></Row>
          <Row variant="gets" label={t("pay.slip.gets", { name: recipient.nickname ?? firstWord(recipient.name) })}>
            <span className="pay-slip__figure"><ChangingValue value={formatMoney({ amount: quote.targetAmount, currency: quote.targetCurrency })} /></span>
          </Row>
        </dl>
        <dl className="rows pay-slip__terms">
          <Row label={t("pay.slip.arrives")}>{quote.deliveryEstimate}</Row>
          {intent.reference && <Row label={t("pay.slip.reference")}>{intent.reference}</Row>}
          <Row label={t("pay.slip.payWith")}>{intent.paymentMethod.label}</Row>
          <Row variant="total" label={t("pay.slip.charge")}><ChangingValue value={formatMoney(intent.charge)} /></Row>
        </dl>
      </div>

      {expired ? (
        <div className="pay-slip__note">
          <Notice tone="caution" title={t("pay.slip.expiredTitle")}><p>{t("pay.slip.expiredBody")}</p></Notice>
          {onRefresh && <Button block loading={refreshing} onClick={onRefresh}>{t("pay.slip.refresh")}</Button>}
        </div>
      ) : intent.status === "CONFIRMED" ? (
        <p className="pay-slip__done">
          <Icon name="check" size={16} />{t("pay.slip.CONFIRMED")}
          {intent.transferId && <Link className="text-link slip__view" href={`/transactions/${intent.transferId}`}>{t("pay.slip.viewTransfer")}</Link>}
        </p>
      ) : intent.status === "CANCELLED" ? (
        <p className="pay-slip__done">{t("pay.slip.CANCELLED")}</p>
      ) : !intent.limit.allowed ? (
        <div className="pay-slip__note">
          <Notice tone="caution" title={t("pay.slip.limitTitle")}>{intent.limit.message && <p>{intent.limit.message}</p>}</Notice>
          <div className="pay-slip__actions">
            {onEdit && <Button variant="neutral" onClick={onEdit} aria-label={t("pay.slip.editLabel")}>{t("pay.slip.edit")}</Button>}
            {upgrade && <ButtonLink href={kycHref}>{t("pay.slip.upgrade")}</ButtonLink>}
          </div>
        </div>
      ) : (onEdit || onConfirm) && (
        <div className="pay-slip__actions">
          {onEdit && <Button variant="neutral" onClick={onEdit} aria-label={t("pay.slip.editLabel")}>{t("pay.slip.edit")}</Button>}
          {onConfirm && <Button onClick={onConfirm}>{t("pay.slip.confirm")}</Button>}
        </div>
      )}
    </article>
  );
}
