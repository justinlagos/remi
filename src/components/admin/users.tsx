"use client";

import { useState } from "react";
import { EmptyState, PageHeader, SearchField } from "@/components/page";
import { Button, ErrorState } from "@/components/ui";
import { adminApi } from "@/lib/api";
import type { AdminUser } from "@/lib/api/admin";
import { formatDate, formatMoney } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";
import { KycBadge, TableRegion, TableSkeleton, countryName, plural } from "./parts";

export function UsersScreen() {
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const users = useQuery(() => adminApi.getAdminUsers(term.trim() || undefined), [term]);

  return (
    <div className="stack stack--lg">
      <PageHeader title={t("admin.users.title")} lead={t("admin.users.lead")} />
      <div className="admin-toolbar">
        <SearchField id="admin-users-search" placeholder={t("admin.users.search")} value={search} onValue={setSearch} />
      </div>
      <div className="card admin-card--table">
        {users.error ? <ErrorState error={users.error} onRetry={users.reload} />
          : !users.data ? <TableSkeleton />
          : users.data.length === 0 ? (term.trim() ? (
            <div className="stack">
              <EmptyState icon="search" title={t("admin.filtered.title")} body={t("admin.filtered.body")} />
              <div className="text-center"><Button variant="neutral" size="sm" onClick={() => setSearch("")}>{t("admin.filter.clear")}</Button></div>
            </div>
          ) : <EmptyState icon="people" title={t("admin.users.none")} body={t("admin.users.noneBody")} />)
          : <UsersTable users={users.data} />}
      </div>
    </div>
  );
}

function UsersTable({ users }: { users: AdminUser[] }) {
  const caption = plural(users.length, "admin.users.captionOne", "admin.users.caption");
  return (
    <TableRegion label={caption}>
      <table className="admin-table">
        <caption className="admin-table__caption">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t("admin.users.name")}</th>
            <th scope="col">{t("admin.users.country")}</th>
            <th scope="col">{t("admin.users.tier")}</th>
            <th scope="col">{t("admin.users.kyc")}</th>
            <th scope="col" className="admin-num">{t("admin.users.month")}</th>
            <th scope="col">{t("admin.users.joined")}</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <th scope="row">
                <span className="admin-cell-stack">
                  <span className="admin-cell-strong">{user.name}</span>
                  <span className="admin-cell-meta">{user.email}</span>
                  <code className="admin-cell-meta">{user.id}</code>
                </span>
              </th>
              <td>{countryName(user.country)}</td>
              <td>{t(`admin.tier.${user.kycTier}` as MessageKey)}</td>
              <td><KycBadge status={user.kycStatus} /></td>
              <td className="admin-num">{formatMoney(user.transfersThisMonth)}</td>
              <td>{formatDate(user.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableRegion>
  );
}
