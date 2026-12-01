"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState, PageHeader, SearchField } from "@/components/page";
import { Button, ErrorState } from "@/components/ui";
import { adminApi } from "@/lib/api";
import type { AdminConversation } from "@/lib/api/admin";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { TableRegion, TableSkeleton, formatDateTime, plural } from "./parts";

export function ConversationsScreen() {
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const query = useQuery(() => adminApi.getConversations(term.trim() || undefined), [term]);

  return (
    <div className="stack stack--lg">
      <PageHeader title={t("admin.conv.title")} lead={t("admin.conv.lead")} />
      <div className="admin-toolbar">
        <SearchField id="admin-conv-search" placeholder={t("admin.conv.search")} value={search} onValue={setSearch} />
      </div>
      <div className="card admin-card--table">
        {query.error ? <ErrorState error={query.error} onRetry={query.reload} />
          : !query.data ? <TableSkeleton />
          : query.data.length === 0 ? (term.trim() ? (
            <div className="stack">
              <EmptyState icon="search" title={t("admin.filtered.title")} body={t("admin.filtered.body")} />
              <div className="text-center"><Button variant="neutral" size="sm" onClick={() => setSearch("")}>{t("admin.filter.clear")}</Button></div>
            </div>
          ) : <EmptyState icon="list" title={t("admin.conv.none")} body={t("admin.conv.noneBody")} />)
          : <ConversationsTable rows={query.data} />}
      </div>
    </div>
  );
}

function ConversationsTable({ rows }: { rows: AdminConversation[] }) {
  const caption = plural(rows.length, "admin.conv.captionOne", "admin.conv.caption");
  return (
    <TableRegion label={caption}>
      <table className="admin-table">
        <caption className="admin-table__caption">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t("admin.conv.name")}</th>
            <th scope="col">{t("admin.conv.user")}</th>
            <th scope="col" className="admin-num">{t("admin.conv.turns")}</th>
            <th scope="col">{t("admin.conv.updated")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">
                <span className="admin-cell-stack">
                  <Link className="admin-link" href={`/admin/conversations/${row.id}`}>{row.title}</Link>
                  <code className="admin-cell-meta">{row.id}</code>
                </span>
              </th>
              <td>{row.userName}</td>
              <td className="admin-num">{row.turns}</td>
              <td className="admin-nowrap">{formatDateTime(row.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableRegion>
  );
}
