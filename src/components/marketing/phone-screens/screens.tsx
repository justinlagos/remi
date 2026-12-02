import type { Quote } from "@/lib/api";
import { t } from "@/messages/en";
import { mt } from "@/messages/marketing.en";
import { LogoSymbol } from "@/components/logo";
import { Icon } from "@/components/ui";
import { EXAMPLE_RECIPIENT } from "./example-data";
import { FlowBar, Figure, PillButton, quoteFigures, Rows, Screen, ScreenAvatar, ScreenTitle } from "./screen-parts";

/**
 * The four example screens of the send flow, in order. Names come from example-data.ts and are
 * invented; every figure comes from the example quote (api.createQuote) passed in.
 */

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

/** Step 1: asking Remi. The visitor's request, Remi's answer and the slip it prepared. */
export function ChatScreen({ quote }: { quote: Quote | null }) {
  const figures = quoteFigures(quote);
  const name = EXAMPLE_RECIPIENT.name.split(" ")[0]!;
  return (
    <Screen>
      <div className="mkt-scr__bar">
        <span className="mkt-scr__mark"><LogoSymbol size={18} colour="white" decorative /></span>
        <span className="mkt-scr__bar-title">Remi</span>
      </div>
      <span className="mkt-scr__bubble" data-from="you">{mt("phone.chat.you", { name })}</span>
      <span className="mkt-scr__bubble">{mt("phone.chat.remi", { name: EXAMPLE_RECIPIENT.name, bank: EXAMPLE_RECIPIENT.bankName, ending: EXAMPLE_RECIPIENT.accountEnding })}</span>
      <div className="mkt-scr__card">
        <span className="mkt-scr__item-title">{t("pay.slip.title")}</span>
        <Rows rows={[
          { label: t("pay.slip.send"), value: figures.send },
          { label: t("pay.slip.fees"), value: figures.fee },
          { label: t("pay.slip.gets", { name }), value: figures.gets, variant: "total" },
        ]} />
      </div>
      <span className="mkt-scr__spacer" />
      <span className="mkt-scr__composer">{t("remi.composer.placeholder")}</span>
    </Screen>
  );
}

/** Step 3: the PIN. Nothing is paid until it is entered; three of four digits are in. */
export function PinScreen({ quote }: { quote: Quote | null }) {
  const figures = quoteFigures(quote);
  return (
    <Screen>
      <ScreenTitle align="center">{t("pay.confirm.pinTitle")}</ScreenTitle>
      <span className="mkt-scr__caption mkt-scr__centre">{mt("phone.pin.paying", { amount: figures.send ?? "", name: EXAMPLE_RECIPIENT.name })}</span>
      <span className="mkt-scr__pin"><i data-on="true" /><i data-on="true" /><i data-on="true" /><i /></span>
      <span className="mkt-scr__spacer" />
      <span className="mkt-scr__keypad">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0"].map((key, index) => <span key={index}>{key}</span>)}
        <span><Icon name="erase" /></span>
      </span>
    </Screen>
  );
}
