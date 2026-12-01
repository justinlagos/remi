"use client";

import { useState } from "react";
import { CorridorRates, MonthSummary, TransferRow } from "@/components/account";
import { EmptyState, PageHeader, RowsSkeleton, SearchField } from "@/components/page";
import { SegmentedControl, type SegmentOption } from "@/components/primitives/segmented-control";
import { Button, ErrorState } from "@/components/ui";
import { api, type Activity, type ActivityStatus } from "@/lib/api";
import { useSession } from "@/components/session";
import { dayGroup, firstName } from "@/lib/format";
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
      <PageHeader title={t("tx.title")} lead={<Greeting />} />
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

/** "Hi Tola · Standard tier": who this is, and the tier their limits come from. */
function Greeting() {
  const { state } = useSession();
  const kyc = useQuery(() => api.getKyc(), []);
  const name = state.status === "authenticated" ? firstName(state.session.user.name) : "";
  if (!name) return null;
  return kyc.data ? t("account.greetingTier", { name, tier: t(`account.tier.${kyc.data.tier}`) }) : t("account.greeting", { name });
}

/** Transfers under "Today", "Yesterday" or their month, in the order the backend sent them. */
function groupByDay(items: Activity[]): { key: string; label: string; items: Activity[] }[] {
  const now = new Date();
  const groups: { key: string; label: string; items: Activity[] }[] = [];
  for (const item of items) {
    const group = dayGroup(item.createdAt, now);
    const label = group.kind === "TODAY" ? t("account.group.today") : group.kind === "YESTERDAY" ? t("account.group.yesterday") : group.month;
    const last = groups.at(-1);
    if (last?.key === group.key) last.items.push(item);
    else groups.push({ key: group.key, label, items: [item] });
  }
  return groups;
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
        <div className={animate ? "acct-groups enter" : "acct-groups"} aria-busy={loadingMore}>
          {groupByDay(items).map((group) => (
            <div key={group.key} className="acct-group">
              <h3 className="acct-group__title">{group.label}</h3>
              <ul>{group.items.map((activity) => <TransferRow key={activity.id} activity={activity} />)}</ul>
            </div>
          ))}
        </div>
        {nextCursor && <div className="card__foot"><Button variant="neutral" block loading={loadingMore} onClick={loadMore}>{t("common.loadMore")}</Button></div>}
      </div>
      {moreError && <ErrorState error={moreError} onRetry={() => void loadMore()} />}
    </>
  );
}
