"use client";

import Link from "next/link";
import { LogoSymbol } from "@/components/logo";
import { Icon, StatusBadge } from "@/components/ui";
import { api, type Activity } from "@/lib/api";
import { formatListDate, formatMoney, initials } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/**
 * One transfer in Activity: the shared activity row (name and amount; status, date and the other
 * side's amount), with a third line where there is more to say. A refunded transfer says how much
 * was refunded and where it went, from `GET /transfers/:id`; one made with Remi says so.
 */
export function TransferRow({ activity, now }: { activity: Activity; now?: Date }) {
  const incoming = activity.direction === "IN";
  const secondary = activity.secondaryAmount && activity.secondaryAmount.currency !== activity.primaryAmount.currency ? activity.secondaryAmount : null;
  const refunded = activity.status === "REFUNDED";
  const remi = activity.channel === "REMI";
  return (
    <li>
      <Link className="list-item activity-row" href={`/transactions/${activity.id}`}>
        {/* The person, not an arrow: every row here is money going out, so the face is what tells rows apart. */}
        <span className={incoming ? "avatar avatar--positive" : "avatar"} aria-hidden="true">{incoming ? <Icon name="in" /> : initials(activity.title)}</span>
        <span className="activity-row__body">
          <span className="activity-row__line">
            <span className="activity-row__title">{activity.title}</span>
            <span className={incoming ? "activity-row__amount activity-row__amount--in" : "activity-row__amount"}>
              {formatMoney(activity.primaryAmount, { sign: activity.direction })}
            </span>
          </span>
          <span className="activity-row__line activity-row__line--sub">
            <span className="activity-row__meta">
              <StatusBadge status={activity.status} />
              <span className="activity-row__date">{formatListDate(activity.createdAt, now)}</span>
            </span>
            {secondary && <span className="activity-row__secondary">{formatMoney(secondary)}</span>}
          </span>
          {(refunded || remi) && (
            <span className="acct-row__extra">
              {remi && <span className="acct-row__channel"><RemiMarkGlyph />{t("account.row.channel.REMI")}</span>}
              {refunded && <RefundLine id={activity.id} />}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

function RefundLine({ id }: { id: string }) {
  const detail = useQuery(() => api.getTransfer(id), [id]);
  const refund = detail.data?.refund;
  if (!refund) return null;
  return (
    <span className="acct-row__refund" data-refund={refund.status}>
      {t(`account.row.refund.${refund.status}`, { amount: formatMoney(refund.amount), destination: refund.destination })}
    </span>
  );
}

/** Remi's mark at text size, beside "With Remi". */
function RemiMarkGlyph() {
  return <LogoSymbol size={12} decorative />;
}
