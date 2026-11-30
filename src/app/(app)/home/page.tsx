"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ActivityRow } from "@/components/activity-row";
import { ButtonLink, CurrencyMark, ErrorState, MoneyInput, Skeleton } from "@/components/ui";
import { api, type HomeBlockType } from "@/lib/api";
import { formatMoney, formatRate } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="stack">
      <div className="between"><h2 className="title-section">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

function Balances() {
  const query = useQuery(() => api.getBalances(), []);
  return (
    <Section title={t("home.balances")}>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <Skeleton height={132} /> : (
        <ul className="grid-balances">
          {query.data.map((balance) => (
            <li key={balance.id}>
              <Link href={`/balances/${balance.id}`} className="card balance-card">
                <span className="cluster"><CurrencyMark code={balance.currency} /><span>{balance.name}</span></span>
                <span className="title-section text-primary bold num">{formatMoney({ amount: balance.amount, currency: balance.currency })}</span>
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
    <Section title={t("home.tasks")}>
      <ul className="stack">
        {query.data.items.map((task) => (
          <li key={task.id} className="panel between">
            <span>
              <span className="bold text-primary body-large" style={{ display: "block" }}>
                {formatMoney(task.secondaryAmount ?? task.primaryAmount)} to {task.title}
              </span>
              {t("task.awaiting")}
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
    <Section title={t("home.activity")} action={<Link href="/transactions" className="bold" style={{ color: "var(--color-content-link)" }}>{t("common.seeAll")}</Link>}>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <Skeleton count={3} /> :
        query.data.items.length === 0 ? <p>{t("home.noActivity")}</p> :
          <ul>{query.data.items.map((activity) => <ActivityRow key={activity.id} activity={activity} />)}</ul>}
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
  return (
    <Section title={t("home.calculator")}>
      <div className="card stack">
        <MoneyInput id="calc-from" label={t("send.amount.from")} value={amount} currency={source} currencies={currencies.data} onValue={setAmount} onCurrency={setSource} />
        <MoneyInput id="calc-to" label={t("send.amount.to")} value={quote.data ? quote.data.targetAmount.toFixed(2) : ""} currency={target} currencies={currencies.data} onCurrency={setTarget} />
        <div aria-live="polite">
          {quote.error ? <p style={{ color: "var(--color-sentiment-negative)" }}>{quote.error.message}</p> : quote.data ? (
            <p>{t("send.amount.rate")}: 1 {source} = {formatRate(quote.data.rate)} {target} · {t("send.amount.fee")}: {formatMoney({ amount: quote.data.fee.total, currency: source })}</p>
          ) : <p>{t("send.amount.hint")}</p>}
        </div>
        <div><ButtonLink href={`/send?amount=${encodeURIComponent(amount)}&source=${source}`} variant="secondary">{t("calc.send")}</ButtonLink></div>
      </div>
    </Section>
  );
}

const BLOCKS: Record<HomeBlockType, () => ReactNode> = {
  BALANCES: Balances, TASKS: Tasks, ACTIVITY: RecentActivity, CALCULATOR: Calculator,
};

export default function HomePage() {
  const layout = useQuery(() => api.getHomeLayout(), []);
  return (
    <div className="stack stack--lg">
      <h1 className="title-screen">{t("home.title")}</h1>
      {layout.error ? <ErrorState error={layout.error} onRetry={layout.reload} /> : !layout.data ? <Skeleton height={132} count={2} /> :
        layout.data.blocks.filter((block) => block.visible).map((block) => {
          const Block = BLOCKS[block.type];
          return <Block key={block.type} />;
        })}
    </div>
  );
}
