"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccountIcon, KindMark, refreshUnreadNotifications, setUnreadNotificationCount } from "@/components/account";
import { PageHeader, RowsSkeleton } from "@/components/page";
import { Button, Chevron, ErrorState } from "@/components/ui";
import { api, type AppNotification } from "@/lib/api";
import { formatListDate, formatTime } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

const FLUSH_MS = 200;

/**
 * The notification centre (`GET /notifications`), newest first. An unread notification is marked
 * read once at least half of it has been on screen (`POST /notifications/read` with its id, a few
 * at a time), and when it is opened. It keeps its "New" mark for the rest of this visit, so the user
 * can still see what came in since last time. Mark all as read marks every one, including those not
 * scrolled to yet, and clears the marks. The bell's count follows (components/account/unread.ts).
 */
export default function NotificationsPage() {
  const query = useQuery(() => api.getNotifications(), []);
  const [cleared, setCleared] = useState(false);
  const [marking, setMarking] = useState(false);
  const [markError, setMarkError] = useState<Error | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const marker = useMarkOnView();

  const items = query.data;
  const hadUnread = Boolean(items?.some((item) => !item.read));

  async function markAll() {
    if (marking || cleared) return;
    setMarking(true);
    setMarkError(null);
    try {
      await api.markNotificationsRead();
      setCleared(true);
      setUnreadNotificationCount(0);
      setAnnouncement(t("account.notifications.allRead"));
    } catch (reason) {
      setMarkError(reason instanceof Error ? reason : new Error(t("error.generic")));
    } finally {
      setMarking(false);
      void refreshUnreadNotifications();
    }
  }

  return (
    <div className="stack stack--lg">
      <PageHeader title={t("account.notifications.title")} lead={t("account.notifications.lead")}
        actions={hadUnread ? (
          // Stays in place once everything is read, so focus is not lost; it then does nothing.
          <Button variant="secondary" size="sm" loading={marking} aria-disabled={cleared || undefined} onClick={() => void markAll()}>
            {t("account.notifications.markAll")}
          </Button>
        ) : undefined} />
      <p className="sr-only" role="status">{announcement}</p>
      {markError && <ErrorState title={t("account.notifications.markFailed")} error={markError} onRetry={() => void markAll()} />}
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !items ? <div className="card card--list"><RowsSkeleton count={4} figure={false} /></div> :
        items.length === 0 ? (
          <div className="empty">
            <span className="empty__mark" aria-hidden="true"><AccountIcon name="bell" size={24} /></span>
            <div className="empty__text">
              <p className="empty__title">{t("account.notifications.empty")}</p>
              <p>{t("account.notifications.emptyBody")}</p>
            </div>
          </div>
        ) : (
          <div className="card card--list">
            <ul className="enter acct-notices">
              {items.map((item) => <NotificationItem key={item.id} item={item} isNew={!item.read && !cleared} marker={marker} />)}
            </ul>
          </div>
        )}
    </div>
  );
}

type Marker = ReturnType<typeof useMarkOnView>;

function NotificationItem({ item, isNew, marker }: { item: AppNotification; isNew: boolean; marker: Marker }) {
  const content = (
    <>
      <KindMark kind={item.kind} />
      <span className="list-item__body">
        <span className="acct-notice__top">
          <span className="acct-notice__title">{item.title}</span>
          {/* New: a dot beside the title, and the word for screen readers; the row's weight says the rest. */}
          {isNew && <span className="acct-notice__new"><span className="sr-only">{t("account.notifications.new")}</span></span>}
        </span>
        <span className="acct-notice__body">{item.body}</span>
        <time className="acct-notice__time" dateTime={item.createdAt}>{formatListDate(item.createdAt)}, {formatTime(item.createdAt)}</time>
      </span>
    </>
  );
  return (
    <li className="acct-notice" data-new={isNew || undefined} data-id={item.id} ref={item.read ? undefined : marker.watch}>
      {item.href ? (
        // Paths come from the backend and may belong to another release, so they are not prefetched.
        <Link className="list-item acct-notice__item" href={item.href} prefetch={false} onClick={item.read ? undefined : () => marker.now(item.id)}>
          {content}
          <Chevron />
        </Link>
      ) : <div className="list-item acct-notice__item">{content}</div>}
    </li>
  );
}

/**
 * Marks unread notifications read as they come into view: each is watched until half of it has
 * been on screen, then queued; the queue is sent a moment later in one request. Opening one sends
 * it at once. A failed request is tried again the next time the notification is seen.
 */
function useMarkOnView() {
  const queued = useRef(new Set<string>());
  const sent = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const observer = useRef<IntersectionObserver | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const ids = [...queued.current].filter((id) => !sent.current.has(id));
    queued.current.clear();
    if (!ids.length) return;
    for (const id of ids) sent.current.add(id);
    api.markNotificationsRead(ids)
      .catch(() => { for (const id of ids) sent.current.delete(id); })
      .finally(() => void refreshUnreadNotifications());
  }, []);

  const queue = useCallback((id: string, at = FLUSH_MS) => {
    if (sent.current.has(id)) return;
    queued.current.add(id);
    if (at === 0) { flush(); return; }
    timer.current ??= setTimeout(flush, at);
  }, [flush]);

  // Anything still queued is sent when the screen closes.
  useEffect(() => () => { observer.current?.disconnect(); flush(); }, [flush]);

  /** A ref for an unread item: watched until it has been seen. The id is read from `data-id`. */
  const watch = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    observer.current ??= new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const id = (entry.target as HTMLElement).dataset.id;
        if (id) queue(id);
        observer.current?.unobserve(entry.target);
      }
    }, { threshold: 0.5 });
    observer.current.observe(node);
    return () => observer.current?.unobserve(node);
  }, [queue]);
  const now = useCallback((id: string) => queue(id, 0), [queue]);
  return { watch, now };
}
