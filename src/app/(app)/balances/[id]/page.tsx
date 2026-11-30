"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { ActivityRow } from "@/components/activity-row";
import { ButtonLink, CurrencyMark, ErrorState, Icon, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

const DETAILS_ID = "account-details";

export default function BalancePage() {
  const { id } = useParams<{ id: string }>();
  const balance = useQuery(() => api.getBalance(id), [id]);
  const currency = balance.data?.currency;
  const activity = useQuery(() => (currency ? api.getActivities({ currency, size: 10 }) : Promise.resolve(null)), [currency]);
  const detailsHeading = useRef<HTMLHeadingElement>(null);
  const loaded = balance.data != null;

  // "Add money" links here with #account-details. The section only exists once the balance has
  // loaded, so move to it then, and give its heading focus for keyboard and screen reader users.
  useEffect(() => {
    if (!loaded || window.location.hash !== `#${DETAILS_ID}`) return;
    detailsHeading.current?.scrollIntoView({ block: "start" });
    detailsHeading.current?.focus({ preventScroll: true });
  }, [loaded]);

  return (
    <div className="stack stack--lg">
      <div><Link href="/home" className="icon-btn" aria-label={t("common.back")}><Icon name="back" /></Link></div>
      {balance.error ? <ErrorState error={balance.error} onRetry={balance.reload} /> : !balance.data ? <Skeleton height={160} /> : (
        <div className="stack stack--lg enter">
          <div className="card stack stack--md">
            <span className="balance-card__name"><CurrencyMark code={balance.data.currency} /><span className="body-large text-primary">{balance.data.name}</span></span>
            <h1 className="display">{formatMoney({ amount: balance.data.amount, currency: balance.data.currency })}</h1>
            <div className="cluster">
              <ButtonLink href={`/send?source=${balance.data.currency}`}>{t("balance.send")}</ButtonLink>
              {balance.data.accountDetails.length > 0 && <ButtonLink href={`#${DETAILS_ID}`} variant="secondary">{t("balance.add")}</ButtonLink>}
            </div>
          </div>
          <section className="section" aria-labelledby={DETAILS_ID}>
            <h2 className="title-body" id={DETAILS_ID} tabIndex={-1} ref={detailsHeading}>{t("balance.accountDetails")}</h2>
            {balance.data.accountDetails.length === 0 ? <p className="panel">{t("balance.noDetails")}</p> : (
              <div className="card stack">
                <p>{t("balance.addHelp", { currency: balance.data.currency })}</p>
                <dl className="rows">
                  {balance.data.accountDetails.map((detail) => (
                    <div className="row" key={detail.label}><dt>{detail.label}</dt><dd className="row__value">{detail.value}</dd></div>
                  ))}
                </dl>
              </div>
            )}
          </section>
          <section className="section" aria-labelledby="balance-activity">
            <h2 className="title-body" id="balance-activity">{t("balance.transactions")}</h2>
            {activity.error ? <ErrorState error={activity.error} onRetry={activity.reload} /> : !activity.data ? <Skeleton count={3} /> :
              activity.data.items.length === 0 ? <p className="panel">{t("home.noActivity")}</p> :
                <div className="card card--list"><ul className="enter">{activity.data.items.map((item) => <ActivityRow key={item.id} activity={item} />)}</ul></div>}
          </section>
        </div>
      )}
    </div>
  );
}
