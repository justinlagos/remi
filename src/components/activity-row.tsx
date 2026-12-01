import Link from "next/link";
import type { Activity } from "@/lib/api/types";
import { formatListDate, formatMoney } from "@/lib/format";
import { Chevron, Icon, StatusBadge } from "./ui";

/**
 * One line of activity, always two rows: the title and the amount, then the status and date
 * with the other side's amount. The title ends in an ellipsis when it runs out of room; the date
 * is shown whole or, when a long status leaves no room on a phone, not at all (it stays in the
 * accessible name and on the detail screen), so nothing wraps on its own.
 */
export function ActivityRow({ activity, now }: { activity: Activity; now?: Date }) {
  const incoming = activity.direction === "IN";
  const secondary = activity.secondaryAmount && activity.secondaryAmount.currency !== activity.primaryAmount.currency ? activity.secondaryAmount : null;
  return (
    <li>
      <Link className="list-item activity-row" href={`/transactions/${activity.id}`}>
        <span className={incoming ? "avatar avatar--positive" : "avatar"} aria-hidden="true"><Icon name={incoming ? "in" : "out"} /></span>
        <span className="activity-row__body">
          {/* Two lines that size on their own: name and amount; then status, date and the other side's amount. */}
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
        </span>
        <Chevron />
      </Link>
    </li>
  );
}
