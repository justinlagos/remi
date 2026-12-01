"use client";

import { ActivityRow } from "@/components/activity-row";
import { RowsSkeleton } from "@/components/page";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { CardError, CardFrame } from "../card-frame";

/** Recent transfers, drawn with the activity row the Activity screen uses. */
export function ActivityCard({ activityIds }: { activityIds: string[] }) {
  const query = useQuery(async () => {
    const settled = await Promise.allSettled(activityIds.map((id) => api.getActivity(id)));
    const found = settled.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
    // Every one failing is a failed load; a few missing (deleted, for example) are left out.
    if (!found.length && settled.length && settled[0]!.status === "rejected") throw settled[0].reason;
    return found;
  }, [activityIds]);
  if (query.error) return <CardError error={query.error} onRetry={query.reload} />;
  return (
    <CardFrame label={t("remi.activity.label")} className="remi-card--list">
      {!query.data ? <RowsSkeleton count={Math.min(5, Math.max(1, activityIds.length))} label={t("remi.activity.loading")} />
        : query.data.length === 0 ? <p className="remi-card__note">{t("remi.activity.none")}</p>
          : <ul className="remi-activity">{query.data.map((activity) => <ActivityRow key={activity.id} activity={activity} />)}</ul>}
    </CardFrame>
  );
}
