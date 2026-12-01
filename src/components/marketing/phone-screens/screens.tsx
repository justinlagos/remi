import type { Quote } from "@/lib/api";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import { Icon } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { EXAMPLE_RECIPIENT, EXAMPLE_RECIPIENTS, EXAMPLE_SOURCE } from "./example-data";
import { FlowBar, Figure, PillButton, quoteFigures, Rows, Screen, ScreenAvatar, ScreenTitle } from "./screen-parts";

/**
 * The four example screens of the send flow, in order. Names come from example-data.ts and are
 * invented; every figure comes from the example quote (api.createQuote) passed in.
 */

export function RecipientScreen() {
  return (
    <Screen>
      <FlowBar step={0} />
      <ScreenTitle align="center">{t("send.recipient.title")}</ScreenTitle>
      <div className="mkt-scr__search">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M10.5 18a7.5 7.5 0 110-15 7.5 7.5 0 010 15zM16 16l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        <span>{mt("phone.search")}</span>
      </div>
      <PillButton variant="secondary"><Icon name="plus" />{t("recipients.add")}</PillButton>
      <ul className="mkt-scr__list">
        {EXAMPLE_RECIPIENTS.map((recipient, index) => (
          <li key={recipient.name} className="mkt-scr__item" data-selected={index === 0 || undefined}>
            <ScreenAvatar name={recipient.name} />
            <span className="mkt-scr__item-body">
              <span className="mkt-scr__item-title">{recipient.name}</span>
              {/* Same pattern as the app's recipient list. */}
              <span>{recipient.bankName} {t("recipients.ending", { ending: recipient.accountEnding })} · {recipient.currency}</span>
            </span>
          </li>
        ))}
      </ul>
    </Screen>
  );
}

export function AmountScreen({ quote }: { quote: Quote | null }) {
  const figures = quoteFigures(quote);
  return (
    <Screen>
      <FlowBar step={1} />
      <ScreenTitle align="center">{t("send.amount.title")}</ScreenTitle>
      <div className="mkt-scr__money">
        <span className="mkt-scr__money-label">{t("send.amount.from")}</span>
        <span className="mkt-scr__money-row">
          <span className="mkt-scr__money-value"><Figure value={figures.send && quote ? formatNumber(quote.sourceAmount) : null} width="6ch" /></span>
          <span className="mkt-scr__money-currency">{quote?.sourceCurrency ?? EXAMPLE_SOURCE}</span>
        </span>
      </div>
      <div className="mkt-scr__money">
        <span className="mkt-scr__money-label">{t("send.amount.recipientGets", { name: EXAMPLE_RECIPIENT.name })}</span>
        <span className="mkt-scr__money-row">
          <span className="mkt-scr__money-value"><Figure value={figures.gets && quote ? formatNumber(quote.targetAmount) : null} width="9ch" /></span>
          <span className="mkt-scr__money-currency">{quote?.targetCurrency ?? EXAMPLE_RECIPIENT.currency}</span>
        </span>
      </div>
      <Rows rows={[
        ...figures.feeItems.map((item) => ({ ...item, variant: "sub" as const })),
        { label: t("send.amount.fee"), value: figures.fee },
        { label: t("send.amount.rate"), value: figures.rate },
        { label: t("send.amount.arrives"), value: figures.arrival },
      ]} />
      <p className="mkt-scr__caption">{t("send.amount.feesIncluded")}</p>
      <span className="mkt-scr__spacer" />
      <PillButton>{t("common.continue")}</PillButton>
    </Screen>
  );
}

export function ReviewScreen({ quote }: { quote: Quote | null }) {
  const figures = quoteFigures(quote);
  return (
    <Screen>
      <FlowBar step={3} />
      <ScreenTitle align="center">{t("pay.send.review.title")}</ScreenTitle>
      <div className="mkt-scr__hero">
        <ScreenAvatar name={EXAMPLE_RECIPIENT.name} size="lg" />
        <span>{t("pay.slip.gets", { name: EXAMPLE_RECIPIENT.name })}</span>
        <span className="mkt-scr__display"><Figure value={figures.gets} width="11ch" /></span>
      </div>
      <Rows rows={[
        { label: t("pay.slip.recipient"), value: EXAMPLE_RECIPIENT.name, note: t("pay.slip.destination", { bank: EXAMPLE_RECIPIENT.bankName, ending: EXAMPLE_RECIPIENT.accountEnding }) },
        { label: t("pay.slip.send"), value: figures.send },
        { label: t("pay.slip.fees"), value: figures.fee },
        { label: t("pay.slip.rate"), value: figures.rate },
        { label: t("pay.slip.payWith"), value: mt("phone.pay.method") },
        { label: t("pay.slip.charge"), value: figures.send, variant: "total" },
      ]} />
      <span className="mkt-scr__spacer" />
      <PillButton>{t("pay.slip.confirm")}</PillButton>
    </Screen>
  );
}

export function TransferScreen({ quote }: { quote: Quote | null }) {
  const figures = quoteFigures(quote);
  return (
    <Screen tone="neutral">
      <div className="mkt-scr__bar">
        <span className="mkt-scr__icon"><Icon name="back" /></span>
        <span className="mkt-scr__bar-title">{t("tx.details")}</span>
      </div>
      <div className="mkt-scr__card">
        <div className="mkt-scr__card-head">
          <span className="mkt-scr__item-title">{mt("phone.transfer.title", { name: EXAMPLE_RECIPIENT.name })}</span>
          <span className="mkt-scr__badge"><span className="mkt-scr__dot" />{t("status.PAYING_OUT")}</span>
        </div>
        <span className="mkt-scr__display"><Figure value={figures.send} width="9ch" /></span>
        <Rows rows={[
          { label: t("tx.youSent"), value: figures.send },
          { label: t("tx.theyGet"), value: figures.gets },
        ]} />
      </div>
      <span className="mkt-scr__spacer" />
      <div className="mkt-scr__tabs">
        <span><Icon name="home" />{t("nav.home")}</span>
        <span data-current="true"><Icon name="list" />{t("nav.transactions")}</span>
        <span><Icon name="people" />{t("nav.recipients")}</span>
      </div>
    </Screen>
  );
}
