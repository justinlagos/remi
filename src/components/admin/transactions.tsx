"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { SelectField } from "@/components/form";
import { EmptyState, PageHeader, SearchField } from "@/components/page";
import { Button, ErrorState } from "@/components/ui";
import { adminApi } from "@/lib/api";
import { AmlStatus, type AdminTransaction } from "@/lib/api/admin";
import { ActivityStatus } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";
import { AmlBadge, TableRegion, TableSkeleton, TransferStatus, formatDateTime, plural, statusLabel } from "./parts";

const ALL = "ALL";
const CHANNELS = ["REMI", "CLASSIC"] as const;
type Channel = (typeof CHANNELS)[number];

const allOption = { value: ALL, label: t("admin.all") };
const STATUS_OPTIONS = [allOption, ...ActivityStatus.options.map((value) => ({ value, label: statusLabel(value) }))];
const AML_OPTIONS = [allOption, ...AmlStatus.options.map((value) => ({ value, label: t(`admin.aml.${value}` as MessageKey) }))];
const CHANNEL_OPTIONS = [allOption, ...CHANNELS.map((value) => ({ value, label: t(`admin.channel.${value}`) }))];

/** A filter value from the URL, if it is one of the choices. */
function fromUrl<T extends string>(value: string | null, choices: readonly T[]): T | typeof ALL {
  return value && (choices as readonly string[]).includes(value) ? (value as T) : ALL;
}

/**
 * Every transfer, filtered by status, AML result and channel. The status and AML filters go to
 * the backend; the admin contract's query has no channel, so the channel filter is applied to
 * the list the backend returned. `?status=`, `?aml=` and `?channel=` set the first filters.
 */
export function TransactionsScreen() {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>(() => fromUrl(params.get("status"), ActivityStatus.options));
  const [aml, setAml] = useState<string>(() => fromUrl(params.get("aml"), AmlStatus.options));
  const [channel, setChannel] = useState<string>(() => fromUrl(params.get("channel"), CHANNELS));
  const term = useDebounced(search);
  const query = useQuery(() => adminApi.getAdminTransactions({
    search: term.trim() || undefined,
    statuses: status === ALL ? undefined : [status as ActivityStatus],
    aml: aml === ALL ? undefined : [aml as AmlStatus],
  }), [term, status, aml]);
  const filtered = Boolean(term.trim()) || status !== ALL || aml !== ALL || channel !== ALL;
  const rows = query.data?.filter((item) => channel === ALL || item.channel === (channel as Channel));

  function clear() {
    setSearch("");
    setStatus(ALL);
    setAml(ALL);
    setChannel(ALL);
  }

  return (
    <div className="stack stack--lg">
      <PageHeader title={t("admin.tx.title")} lead={t("admin.tx.lead")} />
      <div className="admin-toolbar admin-toolbar--filters">
        <SearchField id="admin-tx-search" placeholder={t("admin.tx.search")} value={search} onValue={setSearch} />
        <div className="admin-filters">
          <SelectField id="admin-tx-status" label={t("admin.filter.status")} required value={status} onValue={setStatus} options={STATUS_OPTIONS} />
          <SelectField id="admin-tx-aml" label={t("admin.filter.aml")} required value={aml} onValue={setAml} options={AML_OPTIONS} />
          <SelectField id="admin-tx-channel" label={t("admin.filter.channel")} required value={channel} onValue={setChannel} options={CHANNEL_OPTIONS} />
        </div>
      </div>
      <div className="card admin-card--table">
        {query.error ? <ErrorState error={query.error} onRetry={query.reload} />
          : !rows ? <TableSkeleton rows={8} />
          : rows.length === 0 ? (filtered ? (
            <div className="stack">
              <EmptyState icon="search" title={t("admin.filtered.title")} body={t("admin.filtered.body")} />
              <div className="text-center"><Button variant="neutral" size="sm" onClick={clear}>{t("admin.filter.clear")}</Button></div>
            </div>
          ) : <EmptyState icon="activity" title={t("admin.tx.none")} body={t("admin.tx.noneBody")} />)
          : <TransactionsTable rows={rows} />}
      </div>
    </div>
  );
}

function TransactionsTable({ rows }: { rows: AdminTransaction[] }) {
  const caption = plural(rows.length, "admin.count.transfersOne", "admin.count.transfers");
  return (
    <TableRegion label={caption}>
      <table className="admin-table">
        <caption className="admin-table__caption">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t("admin.tx.id")}</th>
            <th scope="col">{t("admin.tx.created")}</th>
            <th scope="col">{t("admin.tx.user")}</th>
            <th scope="col">{t("admin.tx.recipient")}</th>
            <th scope="col">{t("admin.tx.channel")}</th>
            <th scope="col">{t("admin.tx.status")}</th>
            <th scope="col">{t("admin.tx.aml")}</th>
            <th scope="col" className="admin-num">{t("admin.tx.sent")}</th>
            <th scope="col" className="admin-num">{t("admin.tx.gets")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row"><Link className="admin-link" href={`/admin/transactions/${row.id}`}><code>{row.id}</code></Link></th>
              <td className="admin-nowrap">{formatDateTime(row.createdAt)}</td>
              <td>{row.userName}</td>
              <td>{row.recipientName}</td>
              <td>{t(`admin.channel.${row.channel}`)}</td>
              <td><TransferStatus status={row.status} /></td>
              <td><AmlBadge status={row.aml} /></td>
              <td className="admin-num">{formatMoney(row.sourceAmount)}</td>
              <td className="admin-num">{formatMoney(row.targetAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableRegion>
  );
}
