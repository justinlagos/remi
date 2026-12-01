"use client";

import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/page";
import { ErrorState } from "@/components/ui";
import { adminApi } from "@/lib/api";
import type { OutboxMessage } from "@/lib/api/admin";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { TableRegion, TableSkeleton, formatDateTime, plural } from "./parts";

export function OutboxScreen() {
  const query = useQuery(() => adminApi.getOutbox(), []);
  return (
    <div className="stack stack--lg">
      <PageHeader title={t("admin.outbox.title")} lead={t("admin.outbox.lead")} />
      <div className="card admin-card--table">
        {query.error ? <ErrorState error={query.error} onRetry={query.reload} />
          : !query.data ? <TableSkeleton rows={6} />
          : query.data.length === 0 ? <EmptyState icon="receipt" title={t("admin.outbox.none")} body={t("admin.outbox.noneBody")} />
          : <OutboxTable messages={query.data} />}
      </div>
    </div>
  );
}

function OutboxTable({ messages }: { messages: OutboxMessage[] }) {
  const caption = plural(messages.length, "admin.outbox.captionOne", "admin.outbox.caption");
  return (
    <TableRegion label={caption}>
      <table className="admin-table admin-table--outbox">
        <caption className="admin-table__caption">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t("admin.outbox.sent")}</th>
            <th scope="col">{t("admin.outbox.channel")}</th>
            <th scope="col">{t("admin.outbox.to")}</th>
            <th scope="col">{t("admin.outbox.subject")}</th>
            <th scope="col">{t("admin.outbox.body")}</th>
            <th scope="col">{t("admin.outbox.transfer")}</th>
          </tr>
        </thead>
        <tbody>
          {messages.map((message) => (
            <tr key={message.id}>
              <td className="admin-nowrap">{formatDateTime(message.createdAt)}</td>
              <td>{t(`admin.message.${message.channel}`)}</td>
              <th scope="row" className="admin-cell-plain admin-cell-break">{message.to}</th>
              <td>{message.subject ?? <span className="text-secondary">{t("admin.outbox.noSubject")}</span>}</td>
              <td className="admin-cell-wide">{message.body}</td>
              <td>
                {message.transferId
                  ? <Link className="admin-link" href={`/admin/transactions/${message.transferId}`}><code>{message.transferId}</code></Link>
                  : <span className="text-secondary">{t("admin.none")}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableRegion>
  );
}
