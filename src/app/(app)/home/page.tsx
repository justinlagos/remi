"use client";

import Link from "next/link";
import { useState } from "react";
import { ActivityRow } from "@/components/activity-row";
import { EmptyState, PageHeader, RowsSkeleton } from "@/components/page";
import { useSession } from "@/components/session";
import { ButtonLink, ErrorState, Icon } from "@/components/ui";
import { api } from "@/lib/api";
import { firstName, partOfDay } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";

/**
 * Home until Remi, the conversational agent, takes this place: a greeting, Send money and the
 * latest activity. Remi Boost holds no balances, so there is no total and no Add money.
 */
export default function HomePage() {
  const { state } = useSession();
  const name = state.status === "authenticated" ? firstName(state.session.user.name) : "";
  // Home renders only in the browser (inside the session gate), so the local hour is safe to read once here.
  const [part] = useState(() => partOfDay(new Date().getHours()));
  const activity = useQuery(() => api.getActivities({ size: 4 }), []);
  return (
    <div className="stack stack--lg">
      <PageHeader title={name ? t(`home.greeting.${part}` as MessageKey, { name }) : t("home.title")} lead={t("home.lead")}
        actions={<ButtonLink href="/send"><Icon name="out" />{t("nav.send")}</ButtonLink>} />
      <section className="card section" aria-labelledby="home-activity">
        <div className="section__head">
          <h2 id="home-activity">{t("home.activity")}</h2>
          <Link href="/transactions" className="link-action">{t("common.seeAll")}</Link>
        </div>
        {activity.error ? <ErrorState error={activity.error} onRetry={activity.reload} /> : !activity.data ? <RowsSkeleton count={4} /> :
          activity.data.items.length === 0
            ? <EmptyState icon="activity" title={t("home.noActivity")} body={t("home.noActivityBody")} action={{ href: "/send", label: t("nav.send"), icon: "out" }} />
            : <ul className="enter">{activity.data.items.map((item) => <ActivityRow key={item.id} activity={item} />)}</ul>}
      </section>
    </div>
  );
}
