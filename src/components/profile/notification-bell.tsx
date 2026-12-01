"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { WithTooltip } from "@/components/primitives/tooltip";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { ShellIcon } from "./icons";

/**
 * How many notifications are unread, from `GET /notifications`. Asked again on every
 * navigation and when the window comes back into focus, so reading them on /notifications
 * clears the badge once the user moves on.
 */
export function useUnreadCount(): number {
  const pathname = usePathname();
  const query = useQuery(() => api.getNotifications(), [pathname]);
  const { reload } = query;
  useEffect(() => {
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);
  return query.data?.filter((item) => !item.read).length ?? 0;
}

export function unreadLabel(count: number): string {
  if (count === 0) return t("profile.bell.label");
  return count === 1 ? t("profile.bell.unreadOne") : t("profile.bell.unread", { count });
}

/**
 * The bell: a link to /notifications with the unread count as a badge. The count is part of
 * the link's name ("Notifications, 2 unread"), so the badge itself is hidden from assistive
 * technology.
 */
export function NotificationBell({ unread, className }: { unread: number; className?: string }) {
  const pathname = usePathname();
  return (
    <WithTooltip label={t("profile.bell.label")}>
      <Link href="/notifications" className={["icon-btn bell", className].filter(Boolean).join(" ")} aria-label={unreadLabel(unread)}
        aria-current={pathname === "/notifications" ? "page" : undefined}>
        <ShellIcon name="bell" />
        {unread > 0 && <span className="bell__badge" aria-hidden="true">{unread > 9 ? t("profile.bell.many") : unread}</span>}
      </Link>
    </WithTooltip>
  );
}
