import Link from "next/link";
import type { Activity } from "@/lib/api/types";
import { formatDate, formatMoney } from "@/lib/format";
import { Chevron, Icon, StatusBadge } from "./ui";

export function ActivityRow({ activity }: { activity: Activity }) {
  const incoming = activity.direction === "IN";
  return (
    <li>
      <Link className="list-item" href={`/transactions/${activity.id}`}>
        <span className={incoming ? "avatar avatar--accent" : "avatar"} aria-hidden="true"><Icon name={incoming ? "in" : "out"} /></span>
        <span className="list-item__body">
          <span className="list-item__title">{activity.title}</span>
          <span className="list-item__meta">
            <StatusBadge status={activity.status} />
            <span>{formatDate(activity.createdAt)}</span>
          </span>
        </span>
        <span className="list-item__end">
          <span className={incoming ? "list-item__amount list-item__amount--in" : "list-item__amount"}>
            {formatMoney(activity.primaryAmount, { sign: activity.direction })}
          </span>
          {activity.secondaryAmount && activity.secondaryAmount.currency !== activity.primaryAmount.currency &&
            <span className="caption num">{formatMoney(activity.secondaryAmount)}</span>}
        </span>
        <Chevron />
      </Link>
    </li>
  );
}
