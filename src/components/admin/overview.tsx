"use client";

import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/page";
import { ButtonLink, ErrorState, Skeleton } from "@/components/ui";
import { adminApi } from "@/lib/api";
import type { AdminTransaction, ProviderControls } from "@/lib/api/admin";
import { ActivityStatus } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";
import { CHOICE_CONTROLS } from "./controls";
import { Section, TableRegion, TableSkeleton, TransferStatus, formatDateTime, statusLabel } from "./parts";

const ISSUE_STATES: AdminTransaction["status"][] = ["FAILED", "REFUNDED", "UNDER_REVIEW"];
const LATEST = 5;

export function OverviewScreen() {
  const transfers = useQuery(() => adminApi.getAdminTransactions(), []);
  const controls = useQuery(() => adminApi.getProviderControls(), []);
  const list = transfers.data;

  return (
    <div className="stack stack--lg">
      <PageHeader title={t("admin.overview.title")} lead={t("admin.overview.lead")} />
      <div className="admin-grid admin-grid--overview">
        <Section id="overview-states" title={t("admin.overview.byState")} className="card">
          {transfers.error ? <ErrorState error={transfers.error} onRetry={transfers.reload} />
            : !list ? <TableSkeleton rows={6} /> : <StatesTable transfers={list} />}
        </Section>
        <div className="stack stack--lg">
          <Section id="overview-review" title={t("admin.overview.review")} className="card">
            {transfers.error ? <ErrorState error={transfers.error} onRetry={transfers.reload} />
              : !list ? <Skeleton height={64} count={2} />
              : <TransferList items={list.filter((item) => item.status === "UNDER_REVIEW")} empty={{ title: t("admin.overview.reviewEmpty"), body: t("admin.overview.reviewEmptyBody") }} />}
          </Section>
          <Section id="overview-issues" title={t("admin.overview.issues")} lead={t("admin.overview.issuesLead")} className="card"
            action={<Link className="link-action" href="/admin/transactions">{t("admin.overview.seeAll")}</Link>}>
            {transfers.error ? <ErrorState error={transfers.error} onRetry={transfers.reload} />
              : !list ? <Skeleton height={64} count={3} />
              : <TransferList items={list.filter((item) => ISSUE_STATES.includes(item.status)).slice(0, LATEST)} empty={{ title: t("admin.overview.issuesEmpty"), body: t("admin.overview.issuesEmptyBody") }} />}
          </Section>
        </div>
      </div>
      <Section id="overview-controls" title={t("admin.overview.controls")} className="card"
        action={<ButtonLink href="/admin/providers" variant="secondary" size="sm">{t("admin.overview.controlsLink")}</ButtonLink>}>
        {controls.error ? <ErrorState error={controls.error} onRetry={controls.reload} />
          : !controls.data ? <Skeleton height={120} /> : <ControlsInForce controls={controls.data} />}
      </Section>
    </div>
  );
}

/** How many transfers are in each state now. Each state opens the list filtered to it. */
function StatesTable({ transfers }: { transfers: AdminTransaction[] }) {
  const counts = new Map<string, number>();
  for (const item of transfers) counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
  return (
    <TableRegion label={t("admin.overview.byState")}>
      <table className="admin-table admin-table--compact">
        <caption className="sr-only">{t("admin.overview.byState")}</caption>
        <thead>
          <tr><th scope="col">{t("admin.overview.state")}</th><th scope="col" className="admin-num">{t("admin.overview.count")}</th></tr>
        </thead>
        <tbody>
          {ActivityStatus.options.map((status) => {
            const count = counts.get(status) ?? 0;
            return (
              <tr key={status} data-empty={count === 0 || undefined}>
                <th scope="row">
                  {count > 0
                    ? <Link className="admin-link" href={`/admin/transactions?status=${status}`}><TransferStatus status={status} /></Link>
                    : <span className="admin-cell-text">{statusLabel(status)}</span>}
                </th>
                <td className="admin-num">{count}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr><th scope="row">{t("admin.overview.total")}</th><td className="admin-num">{transfers.length}</td></tr>
        </tfoot>
      </table>
    </TableRegion>
  );
}

function TransferList({ items, empty }: { items: AdminTransaction[]; empty: { title: string; body: string } }) {
  if (items.length === 0) return <EmptyState icon="check" title={empty.title} body={empty.body} />;
  return (
    <ul className="admin-list">
      {items.map((item) => (
        <li key={item.id}>
          <Link className="admin-list__link" href={`/admin/transactions/${item.id}`}>
            <span className="admin-list__main">
              <span className="admin-list__title">{t("admin.overview.row", { user: item.userName, recipient: item.recipientName })}</span>
              <span className="admin-list__meta"><code>{item.id}</code><span>{formatDateTime(item.createdAt)}</span></span>
            </span>
            <span className="admin-list__end">
              <span className="admin-list__amount">{formatMoney(item.sourceAmount)}</span>
              <TransferStatus status={item.status} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Each control in plain words, as the Providers screen names it. */
export function controlValue(controls: ProviderControls, key: keyof ProviderControls): string {
  if (key === "kycDelaySeconds" || key === "stepSeconds") return t("admin.providers.seconds", { value: controls[key] });
  if (key === "agentAvailable") return t(controls.agentAvailable ? "admin.providers.on" : "admin.providers.off");
  return t(`admin.control.${key}.${controls[key]}` as MessageKey);
}

const SUMMARY_ORDER: Array<keyof ProviderControls> = [...CHOICE_CONTROLS, "kycDelaySeconds", "stepSeconds", "agentAvailable"];

function ControlsInForce({ controls }: { controls: ProviderControls }) {
  return (
    <dl className="admin-facts admin-facts--columns">
      {SUMMARY_ORDER.map((key) => (
        <div key={key} className="admin-facts__item">
          <dt>{t(`admin.control.${key}` as MessageKey)}</dt>
          <dd>{controlValue(controls, key)}</dd>
        </div>
      ))}
    </dl>
  );
}
