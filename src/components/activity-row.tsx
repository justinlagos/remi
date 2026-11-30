import Link from "next/link";
import type { Activity } from "@/lib/api/types";
import { formatDate, formatMoney } from "@/lib/format";
import { t, type MessageKey } from "@/messages/en";
import { Chevron } from "./ui";

export function ActivityRow({ activity }: { activity: Activity }) {
  const incoming = activity.direction === "IN";
  return (
    <li>
      <Link className="list-item" href={`/transactions/${activity.id}`}>
        <span className="avatar" aria-hidden="true">{incoming ? "↓" : "↑"}</span>
        <span className="list-item__body">
          <span className="list-item__title" style={{ display: "block" }}>{activity.title}</span>
          <span>{t(`status.${activity.status}` as MessageKey)} · {formatDate(activity.createdAt)}</span>
        </span>
        <span className="list-item__end num">
          <span className={`bold ${incoming ? "text-positive" : "text-primary"}`} style={{ display: "block" }}>
            {formatMoney(activity.primaryAmount, { sign: activity.direction })}
          </span>
          {activity.secondaryAmount && activity.secondaryAmount.currency !== activity.primaryAmount.currency &&
            <span className="small">{formatMoney(activity.secondaryAmount)}</span>}
        </span>
        <Chevron />
      </Link>
    </li>
  );
}
