"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ActivityRow } from "@/components/activity-row";
import { useSession } from "@/components/session";
import { ButtonLink, CurrencyMark, ErrorState, MoneyInput, Skeleton } from "@/components/ui";
import { api, type Balance, type BalanceSummary, type HomeBlockType } from "@/lib/api";
import { firstName, formatMoney, formatRate, formatTime, partOfDay } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";

function Section({ block, title, action, card, children }: { block: HomeBlockType; title: string; action?: ReactNode; card?: boolean; children: ReactNode }) {
  const id = `home-${block.toLowerCase()}`;
  return (
    <section className={card ? "card section" : "section"} data-block={block} aria-labelledby={id}>
      <div className="section__head"><h2 id={id}>{title}</h2>{action}</div>
      {children}
    </section>
  );
}

/**
 * "Add money" opens the account details of the balance in the summary's currency (the main
 * balance): money is added by a bank transfer to those details.
 */
function mainBalance(summary: BalanceSummary, balances: Balance[]): Balance | undefined {
  const withDetails = balances.filter((balance) => balance.accountDetails.length > 0);
  return withDetails.find((balance) => balance.currency === summary.total.currency) ?? withDetails[0];
}

/** Total balance, as the backend adds it up, with the two main actions. */
function Summary() {
  const query = useQuery(() => Promise.all([api.getBalanceSummary(), api.getBalances()]), []);
  const [summary, balances] = query.data ?? [];
  const main = summary && balances ? mainBalance(summary, balances) : undefined;
  return (
    <section className="card summary" data-block="SUMMARY" aria-labelledby="home-summary">
      <h2 id="home-summary" className="caption text-secondary">{t("home.summary.title")}</h2>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !summary ? <Skeleton height={112} label={t("common.loading")} /> : (
        <>
          <div className="summary__figure">
            <p className="display">{formatMoney(summary.total)}</p>
            <p className="caption">
              {summary.total.amount === 0 ? t("home.summary.empty")
                : t("home.summary.asOf", { currency: summary.total.currency, time: formatTime(summary.asOf) })}
            </p>
          </div>
          <div className="summary__actions">
            <ButtonLink href="/send">{t("home.summary.send")}</ButtonLink>
            {main && <ButtonLink href={`/balances/${main.id}#account-details`} variant="secondary">{t("home.summary.add")}</ButtonLink>}
          </div>
        </>
      )}
    </section>
  );
}

function Balances() {
  const query = useQuery(() => api.getBalances(), []);
  return (
    <Section block="BALANCES" title={t("home.balances")}>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <Skeleton height={136} /> : (
        <ul className="grid-balances enter">
          {query.data.map((balance) => (
            <li key={balance.id}>
              <Link href={`/balances/${balance.id}`} className="card balance-card">
                <span className="balance-card__name"><CurrencyMark code={balance.currency} /><span>{balance.name}</span></span>
                <span className="balance-card__amount">{formatMoney({ amount: balance.amount, currency: balance.currency })}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Tasks() {
  const query = useQuery(() => api.getActivities({ statuses: ["AWAITING_PAYMENT"], size: 5 }), []);
  if (!query.data?.items.length) return null;
  return (
    <Section block="TASKS" title={t("home.tasks")}>
      <ul className="stack enter">
        {query.data.items.map((task) => (
          <li key={task.id} className="card task">
            <span className="stack stack--sm">
              <span className="bold text-primary num">
                {t("task.title", { amount: formatMoney(task.secondaryAmount ?? task.primaryAmount), name: task.title })}
              </span>
              <span className="status" data-status={task.status}>{t("task.awaiting")}</span>
            </span>
            <ButtonLink href={`/transactions/${task.id}`} size="sm">{t("task.review")}</ButtonLink>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function RecentActivity() {
  const query = useQuery(() => api.getActivities({ size: 4 }), []);
  return (
    <Section block="ACTIVITY" card title={t("home.activity")} action={<Link href="/transactions" className="link-action">{t("common.seeAll")}</Link>}>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <Skeleton count={3} /> :
        query.data.items.length === 0 ? <p>{t("home.noActivity")}</p> :
          <ul className="enter">{query.data.items.map((activity) => <ActivityRow key={activity.id} activity={activity} />)}</ul>}
    </Section>
  );
}

function Calculator() {
  const currencies = useQuery(() => api.getCurrencies(), []);
  const [amount, setAmount] = useState("100");
  const [source, setSource] = useState("GBP");
  const [target, setTarget] = useState("NGN");
  const debounced = useDebounced(amount);
  const value = Number(debounced);
  const quote = useQuery(
    () => (value > 0 ? api.createQuote({ sourceCurrency: source, targetCurrency: target, sourceAmount: value }) : Promise.resolve(null)),
    [value, source, target],
  );
  const shown = quote.error ? null : quote.data ?? null;
  return (
    <Section block="CALCULATOR" card title={t("home.calculator")}>
      <div className="stack">
        <MoneyInput id="calc-from" label={t("send.amount.from")} value={amount} currency={source} currencies={currencies.data} onValue={setAmount} onCurrency={setSource}
          error={quote.error?.message} />
        <MoneyInput id="calc-to" label={t("send.amount.to")} value={shown ? shown.targetAmount.toFixed(2) : ""} currency={target} currencies={currencies.data} onCurrency={setTarget} />
      </div>
      <div aria-live="polite">
        {shown ? (
          <dl className="rows">
            <div className="row"><dt>{t("send.amount.rate")}</dt><dd className="row__value">{t("send.amount.rateValue", { source, rate: formatRate(shown.rate), target })}</dd></div>
            <div className="row"><dt>{t("send.amount.fee")}</dt><dd className="row__value">{formatMoney({ amount: shown.fee.total, currency: source })}</dd></div>
          </dl>
        ) : !quote.error && <p>{t("send.amount.hint")}</p>}
      </div>
      <div><ButtonLink href={`/send?amount=${encodeURIComponent(amount)}&source=${source}`} variant="secondary">{t("calc.send")}</ButtonLink></div>
    </Section>
  );
}

const BLOCKS: Record<HomeBlockType, () => ReactNode> = {
  SUMMARY: Summary, BALANCES: Balances, TASKS: Tasks, ACTIVITY: RecentActivity, CALCULATOR: Calculator,
};

function Greeting() {
  const { state } = useSession();
  const name = state.status === "authenticated" ? firstName(state.session.user.name) : "";
  // Home renders only in the browser (inside the session gate), so the local hour is safe to read once here.
  const [part] = useState(() => partOfDay(new Date().getHours()));
  return <h1 className="title-screen">{name ? t(`home.greeting.${part}` as MessageKey, { name }) : t("home.title")}</h1>;
}

export default function HomePage() {
  const layout = useQuery(() => api.getHomeLayout(), []);
  return (
    <div className="stack stack--lg">
      <Greeting />
      {layout.error ? <ErrorState error={layout.error} onRetry={layout.reload} /> : !layout.data ? <Skeleton height={160} count={2} /> : (
        <div className="home-blocks enter">
          {layout.data.blocks.filter((block) => block.visible).map((block) => {
            const Block = BLOCKS[block.type];
            return <Block key={block.type} />;
          })}
        </div>
      )}
    </div>
  );
}
