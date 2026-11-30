"use client";

import { useState } from "react";
import { ActivityRow } from "@/components/activity-row";
import { Button, ErrorState, Skeleton } from "@/components/ui";
import { api, type Activity, type ActivityStatus } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";

const STATUSES: ActivityStatus[] = ["AWAITING_PAYMENT", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
const PAGE_SIZE = 5;

export default function TransactionsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ActivityStatus | null>(null);
  const term = useDebounced(search);

  return (
    <div className="stack stack--lg">
      <h1 className="title-screen">{t("tx.title")}</h1>
      <div className="stack">
        <label className="sr-only" htmlFor="tx-search">{t("common.search")}</label>
        <input id="tx-search" className="input input--search" type="search" placeholder={t("tx.searchPlaceholder")} value={search} onChange={(event) => setSearch(event.target.value)} />
        <div className="chips" role="group" aria-label={t("tx.status")}>
          <button className="chip" aria-pressed={status === null} onClick={() => setStatus(null)}>{t("tx.filter.all")}</button>
          {STATUSES.map((value) => (
            <button key={value} className="chip" aria-pressed={status === value} onClick={() => setStatus(value)}>{t(`status.${value}` as MessageKey)}</button>
          ))}
        </div>
      </div>
      {/* Keyed by the filters, so changing them starts a fresh list. */}
      <TransactionList key={`${term}|${status ?? ""}`} term={term} status={status} />
    </div>
  );
}

function TransactionList({ term, status }: { term: string; status: ActivityStatus | null }) {
  const filters = { search: term, statuses: status ? [status] : undefined, size: PAGE_SIZE };
  const first = useQuery(() => api.getActivities(filters), [term, status]);
  const [more, setMore] = useState<{ items: Activity[]; nextCursor: string | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<Error | null>(null);

  if (first.error) return <ErrorState error={first.error} onRetry={first.reload} />;
  if (!first.data) return <Skeleton count={4} />;

  const items = [...first.data.items, ...(more?.items ?? [])];
  const nextCursor = more ? more.nextCursor : first.data.nextCursor;
  if (items.length === 0) return <p className="panel">{t("tx.empty")}</p>;

  async function loadMore() {
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await api.getActivities({ ...filters, cursor: nextCursor });
      setMore((previous) => ({ items: [...(previous?.items ?? []), ...page.items], nextCursor: page.nextCursor }));
    } catch (reason) {
      setMoreError(reason instanceof Error ? reason : new Error(t("error.generic")));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <>
      <div className="card card--list">
        <ul className="enter" aria-busy={loadingMore}>{items.map((activity) => <ActivityRow key={activity.id} activity={activity} />)}</ul>
        {nextCursor && <div className="card__foot"><Button variant="neutral" block loading={loadingMore} onClick={loadMore}>{t("common.loadMore")}</Button></div>}
      </div>
      {moreError && <ErrorState error={moreError} />}
    </>
  );
}
