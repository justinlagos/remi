"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ActivityRow } from "@/components/activity-row";
import { EmptyState, PageHeader, RowsSkeleton } from "@/components/page";
import { useSession } from "@/components/session";
import { ButtonLink, CurrencyMark, ErrorState, Icon, MoneyInput, Rhythm } from "@/components/ui";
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

/**
 * The hero: total balance, as the backend adds it up, with the two main actions, on a Midnight
 * panel carrying the brand's directional rhythm.
 */
function Summary() {
  const query = useQuery(() => Promise.all([api.getBalanceSummary(), api.getBalances()]), []);
  const [summary, balances] = query.data ?? [];
  const main = summary && balances ? mainBalance(summary, balances) : undefined;
  return (
    <section className="hero" data-block="SUMMARY" aria-labelledby="home-summary">
      <Rhythm className="hero__rhythm" />
      <div className="hero__body">
        <h2 id="home-summary" className="hero__label">{t("home.summary.title")}</h2>
        {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !summary ? (
          <div className="hero__loading" role="status" aria-label={t("common.loading")}>
            <span className="skeleton skeleton--inverse hero__loading-figure" />
            <span className="skeleton skeleton--inverse hero__loading-line" />
          </div>
        ) : (
          <>
            <div className="hero__figure">
              <p className="display">{formatMoney(summary.total)}</p>
              <p className="hero__note">
                {summary.total.amount === 0 ? t("home.summary.empty")
                  : t("home.summary.asOf", { currency: summary.total.currency, time: formatTime(summary.asOf) })}
              </p>
            </div>
            <div className="hero__actions">
              <ButtonLink href="/send"><Icon name="out" />{t("home.summary.send")}</ButtonLink>
              {main && <ButtonLink href={`/balances/${main.id}#account-details`} variant="secondary"><Icon name="plus" />{t("home.summary.add")}</ButtonLink>}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/** Every balance as a tile: a row that fills its width, or a row that scrolls sideways on phones. */
function Balances() {
  const query = useQuery(() => api.getBalances(), []);
  return (
    <Section block="BALANCES" title={t("home.balances")}>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? (
        <div className="balance-row" role="status" aria-label={t("common.loading")}>
          {[0, 1, 2, 3].map((index) => <span key={index} className="skeleton balance-tile--loading" />)}
        </div>
      ) : query.data.length === 0 ? (
        <EmptyState icon="card" title={t("home.balances.empty")} body={t("home.balances.emptyBody")} />
      ) : (
        <ul className="balance-row enter">
          {query.data.map((balance) => (
            <li key={balance.id}>
              <Link href={`/balances/${balance.id}`} className="card balance-card">
                <CurrencyMark code={balance.currency} />
                <span className="balance-card__text">
                  <span className="balance-card__name">{balance.name}</span>
                  <span className="balance-card__amount">{formatMoney({ amount: balance.amount, currency: balance.currency })}</span>
                </span>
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
      <ul className="stack stack--sm enter">
        {query.data.items.map((task) => (
          <li key={task.id} className="card task">
            <span className="task__mark" aria-hidden="true"><Icon name="out" /></span>
            <span className="task__text">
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
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <RowsSkeleton count={4} /> :
        query.data.items.length === 0
          ? <EmptyState icon="activity" title={t("home.noActivity")} body={t("home.noActivityBody")} action={{ href: "/send", label: t("nav.send"), icon: "out" }} />
          : <ul className="enter">{query.data.items.map((activity) => <ActivityRow key={activity.id} activity={activity} />)}</ul>}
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
  const pending = quote.loading || debounced !== amount;
  const shown = quote.error ? null : quote.data ?? null;
  return (
    <Section block="CALCULATOR" card title={t("home.calculator")}>
      <div className="calculator">
        <div className="calculator__fields">
          <MoneyInput id="calc-from" label={t("send.amount.from")} value={amount} currency={source} currencies={currencies.data} onValue={setAmount} onCurrency={setSource}
            error={quote.error?.message} />
          <MoneyInput id="calc-to" label={t("send.amount.to")} value={shown ? shown.targetAmount.toFixed(2) : ""} currency={target} currencies={currencies.data} onCurrency={setTarget}
            busy={pending && value > 0 && !shown} />
        </div>
        <div className="calculator__result" aria-live="polite">
          {shown ? (
            <dl className="rows">
              <div className="row"><dt>{t("send.amount.rate")}</dt><dd className="row__value">{t("send.amount.rateValue", { source, rate: formatRate(shown.rate), target })}</dd></div>
              <div className="row"><dt>{t("send.amount.fee")}</dt><dd className="row__value">{formatMoney({ amount: shown.fee.total, currency: source })}</dd></div>
            </dl>
          ) : !quote.error && <p>{t("send.amount.hint")}</p>}
          <div><ButtonLink href={`/send?amount=${encodeURIComponent(amount)}&source=${source}`} variant="secondary">{t("calc.send")}</ButtonLink></div>
        </div>
      </div>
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
  return <PageHeader title={name ? t(`home.greeting.${part}` as MessageKey, { name }) : t("home.title")} />;
}

export default function HomePage() {
  const layout = useQuery(() => api.getHomeLayout(), []);
  return (
    <div className="stack stack--lg">
      <Greeting />
      {layout.error ? <ErrorState error={layout.error} onRetry={layout.reload} /> : !layout.data ? (
        <div className="home-blocks" role="status" aria-label={t("common.loading")}>
          <div className="skeleton home-blocks__loading" data-block="SUMMARY" />
          <div className="skeleton home-blocks__loading" data-block="ACTIVITY" />
        </div>
      ) : (
        <div className="home-blocks">
          {layout.data.blocks.filter((block) => block.visible).map((block) => {
            const Block = BLOCKS[block.type];
            return <Block key={block.type} />;
          })}
        </div>
      )}
    </div>
  );
}
