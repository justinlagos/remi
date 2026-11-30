"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { ActivityRow } from "@/components/activity-row";
import { EmptyState, PageHeader, RowsSkeleton } from "@/components/page";
import { useToast } from "@/components/primitives/toast";
import { WithTooltip } from "@/components/primitives/tooltip";
import { ButtonLink, CurrencyMark, ErrorState, Icon, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { formatMoney, inSentence } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

const DETAILS_ID = "account-details";

/** Copies one account detail, so it can be pasted into a banking app, and says so. */
function CopyButton({ label, value }: { label: string; value: string }) {
  const { toast } = useToast();
  const name = t("balance.copy", { label: inSentence(label) });
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: t("balance.copied", { label }) });
    } catch {
      toast({ title: t("balance.copyFailed"), tone: "negative" });
    }
  }
  return (
    <WithTooltip label={name}>
      <button type="button" className="icon-btn copy-btn" aria-label={name} onClick={() => void copy()}><Icon name="copy" /></button>
    </WithTooltip>
  );
}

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
    const heading = detailsHeading.current;
    if (!heading) return;
    window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - 24 });
    heading.focus({ preventScroll: true });
  }, [loaded]);

  const data = balance.data;
  return (
    <div className="stack stack--lg">
      <PageHeader back="/home" title={data ? t("balance.title", { currency: data.currency }) : t("balance.titleLoading")} />
      {balance.error ? <ErrorState error={balance.error} onRetry={balance.reload} /> : !data ? <Skeleton height={200} /> : (
        <div className="stack stack--lg enter">
          <section className="card detail-hero" aria-label={t("balance.amountLabel")}>
            <div className="detail-hero__top">
              <CurrencyMark code={data.currency} />
              <p className="detail-hero__title">{data.name}</p>
            </div>
            <div className="detail-hero__foot">
              <p className="display">{formatMoney({ amount: data.amount, currency: data.currency })}</p>
              <div className="cluster">
                <ButtonLink href={`/send?source=${data.currency}`}><Icon name="out" />{t("balance.send")}</ButtonLink>
                {data.accountDetails.length > 0 && <ButtonLink href={`#${DETAILS_ID}`} variant="secondary"><Icon name="plus" />{t("balance.add")}</ButtonLink>}
              </div>
            </div>
          </section>
          <section className="section" aria-labelledby={DETAILS_ID}>
            <h2 id={DETAILS_ID} tabIndex={-1} ref={detailsHeading}>{t("balance.accountDetails")}</h2>
            {data.accountDetails.length === 0
              ? <EmptyState icon="card" title={t("balance.noDetails")} />
              : (
                <div className="card stack">
                  <p>{t("balance.addHelp", { currency: data.currency })}</p>
                  <dl className="rows">
                    {data.accountDetails.map((detail) => (
                      <div className="row" key={detail.label}>
                        <dt>{detail.label}</dt>
                        <dd className="copy-row"><span className="row__value">{detail.value}</span><CopyButton label={detail.label} value={detail.value} /></dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
          </section>
          <section className="section" aria-labelledby="balance-activity">
            <h2 id="balance-activity">{t("balance.transactions")}</h2>
            {activity.error ? <ErrorState error={activity.error} onRetry={activity.reload} />
              : !activity.data ? <div className="card card--list"><RowsSkeleton count={3} /></div>
                : activity.data.items.length === 0
                  ? <EmptyState icon="activity" title={t("balance.noActivity", { currency: data.currency })} body={t("home.noActivityBody")} />
                  : <div className="card card--list"><ul className="enter">{activity.data.items.map((item) => <ActivityRow key={item.id} activity={item} />)}</ul></div>}
          </section>
        </div>
      )}
    </div>
  );
}
