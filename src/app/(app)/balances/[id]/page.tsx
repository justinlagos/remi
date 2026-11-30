"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ActivityRow } from "@/components/activity-row";
import { ButtonLink, CurrencyMark, ErrorState, Icon, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

export default function BalancePage() {
  const { id } = useParams<{ id: string }>();
  const balance = useQuery(() => api.getBalance(id), [id]);
  const currency = balance.data?.currency;
  const activity = useQuery(() => (currency ? api.getActivities({ currency, size: 10 }) : Promise.resolve(null)), [currency]);

  return (
    <div className="stack stack--lg">
      <div><Link href="/home" className="icon-btn" aria-label={t("common.back")}><Icon name="back" /></Link></div>
      {balance.error ? <ErrorState error={balance.error} onRetry={balance.reload} /> : !balance.data ? <Skeleton height={160} /> : (
        <>
          <div className="stack">
            <span className="cluster"><CurrencyMark code={balance.data.currency} /><span className="body-large">{balance.data.name}</span></span>
            <h1 className="display">{formatMoney({ amount: balance.data.amount, currency: balance.data.currency })}</h1>
            <div className="cluster"><ButtonLink href={`/send?source=${balance.data.currency}`}>{t("nav.send")}</ButtonLink></div>
          </div>
          <section className="stack">
            <h2 className="title-section">{t("balance.accountDetails")}</h2>
            {balance.data.accountDetails.length === 0 ? <p>{t("balance.noDetails")}</p> : (
              <dl className="card rows" style={{ margin: 0 }}>
                {balance.data.accountDetails.map((detail) => (
                  <div className="row" key={detail.label}><dt>{detail.label}</dt><dd className="row__value num" style={{ margin: 0 }}>{detail.value}</dd></div>
                ))}
              </dl>
            )}
          </section>
          <section className="stack">
            <h2 className="title-section">{t("balance.transactions")}</h2>
            {activity.error ? <ErrorState error={activity.error} onRetry={activity.reload} /> : !activity.data ? <Skeleton count={3} /> :
              activity.data.items.length === 0 ? <p>{t("home.noActivity")}</p> :
                <ul>{activity.data.items.map((item) => <ActivityRow key={item.id} activity={item} />)}</ul>}
          </section>
        </>
      )}
    </div>
  );
}
