"use client";

import { useState } from "react";
import { CorridorRates, MonthSummary, TransferRow } from "@/components/account";
import { EmptyState, PageHeader, RowsSkeleton, SearchField } from "@/components/page";
import { SegmentedControl, type SegmentOption } from "@/components/primitives/segmented-control";
import { Button, ErrorState } from "@/components/ui";
import { api, type Activity, type ActivityStatus } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";

/** Each filter is a group of states. Cancelled transfers show under All only. */
const GROUPS = {
  ALL: [],
  IN_PROGRESS: ["CREATED", "PAID_IN", "CONVERTING", "SETTLING", "PAYING_OUT"],
  COMPLETED: ["COMPLETED"],
  REFUNDED: ["REFUNDED"],
  ATTENTION: ["AWAITING_PAYMENT", "UNDER_REVIEW", "FAILED"],
} satisfies Record<string, ActivityStatus[]>;
type Filter = keyof typeof GROUPS;
const ALL: Filter = "ALL";
const FILTERS: SegmentOption<Filter>[] = (Object.keys(GROUPS) as Filter[]).map((value) => ({ value, label: t(`tx.filter.${value}` as MessageKey) }));
const PAGE_SIZE = 5;

/**
 * Activity: this month's total and what is left of the monthly limit, today's rates, then every
 * transfer, searchable and filtered by groups of states, a page at a time. Every figure is the
 * backend's.
 */
export default function TransactionsPage() {
  const [search, setSearchText] = useState("");
  const [filter, setFilterValue] = useState<Filter>(ALL);
  // Rows rise in on the first load only; after a search or a filter they are swapped in place.
  const [changed, setChanged] = useState(false);
  const setSearch = (value: string) => { setChanged(true); setSearchText(value); };
  const setFilter = (value: Filter) => { setChanged(true); setFilterValue(value); };
  const term = useDebounced(search);
  const statuses = GROUPS[filter];
  const key = `${term}|${filter}`;

  return (
    <div className="stack stack--lg">
      <PageHeader title={t("tx.title")} />
      <div className="acct-overview">
        <MonthSummary />
        <CorridorRates />
      </div>
      <section className="section" aria-labelledby="acct-history">
        <h2 id="acct-history" className="acct-section-title">{t("account.history.title")}</h2>
        <div className="toolbar">
          <SearchField id="tx-search" placeholder={t("tx.searchPlaceholder")} value={search} onValue={setSearch} />
          <SegmentedControl variant="chips" label={t("tx.status")} value={filter} onValueChange={setFilter} options={FILTERS} />
        </div>
        {/* Keyed by the filters, so changing them starts a fresh list. */}
        <TransactionList key={key} term={term} statuses={statuses} animate={!changed}
          filtered={Boolean(term.trim()) || filter !== ALL} onClear={() => { setSearch(""); setFilter(ALL); }} />
      </section>
    </div>
  );
}

function TransactionList({ term, statuses, animate, filtered, onClear }: {
  term: string; statuses: ActivityStatus[]; animate: boolean; filtered: boolean; onClear: () => void;
}) {
  const filters = { search: term, statuses: statuses.length ? statuses : undefined, size: PAGE_SIZE };
  const first = useQuery(() => api.getActivities(filters), [term, statuses]);
  const [more, setMore] = useState<{ items: Activity[]; nextCursor: string | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<Error | null>(null);

  if (first.error) return <ErrorState error={first.error} onRetry={first.reload} />;
  if (!first.data) return <div className="card card--list"><RowsSkeleton count={PAGE_SIZE} /></div>;

  const items = [...first.data.items, ...(more?.items ?? [])];
  const nextCursor = more ? more.nextCursor : first.data.nextCursor;
  if (items.length === 0) {
    return filtered ? (
      <div className="stack">
        <EmptyState icon="search" title={t("tx.empty")} body={t("tx.emptyBody")} />
        <div className="text-center"><Button variant="neutral" size="sm" onClick={onClear}>{t("tx.clearFilters")}</Button></div>
      </div>
    ) : <EmptyState icon="activity" title={t("home.noActivity")} body={t("home.noActivityBody")} action={{ href: "/send", label: t("nav.send"), icon: "out" }} />;
  }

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
        <ul className={animate ? "enter" : undefined} aria-busy={loadingMore}>{items.map((activity) => <TransferRow key={activity.id} activity={activity} />)}</ul>
        {nextCursor && <div className="card__foot"><Button variant="neutral" block loading={loadingMore} onClick={loadMore}>{t("common.loadMore")}</Button></div>}
      </div>
      {moreError && <ErrorState error={moreError} onRetry={() => void loadMore()} />}
    </>
  );
}
