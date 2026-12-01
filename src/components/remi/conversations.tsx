"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState, RowsSkeleton, SearchField } from "@/components/page";
import { Button, ErrorState, Icon } from "@/components/ui";
import type { AgentThread } from "@/lib/api";
import { formatListDate } from "@/lib/format";
import type { QueryState } from "@/lib/use-query";
import { t } from "@/messages/en";

/**
 * The conversations with Remi, newest first, with search and New conversation. A column beside
 * the thread from 1024 px, a sheet below that (RemiScreen decides which).
 */
export function Conversations({ query, search, onSearch, currentId, onNew, onPick, idPrefix, title }: {
  query: QueryState<AgentThread[]>;
  search: string;
  onSearch: (value: string) => void;
  currentId: string | null;
  onNew: () => void;
  onPick?: () => void;
  idPrefix: string;
  /** The heading, when it has to be something else (the sheet's title). */
  title?: ReactNode;
}) {
  const threads = query.data;
  return (
    <div className="remi-threads">
      <div className="remi-threads__head">
        {title ?? <h2 className="remi-threads__title">{t("remi.threads.title")}</h2>}
        <Button variant="secondary" size="sm" onClick={onNew}><Icon name="plus" />{t("remi.threads.new")}</Button>
      </div>
      <SearchField id={`${idPrefix}-thread-search`} placeholder={t("remi.threads.search")} value={search} onValue={onSearch} />
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} />
        : !threads ? <RowsSkeleton count={4} figure={false} label={t("remi.threads.loading")} />
          : threads.length === 0 ? (search.trim()
            ? <EmptyState icon="search" title={t("remi.threads.empty")} body={t("remi.threads.emptyBody")} />
            : <EmptyState icon="list" title={t("remi.threads.none")} body={t("remi.threads.noneBody")} />)
            : (
              <ul className="remi-threads__list">
                {threads.map((thread) => {
                  const current = thread.id === currentId;
                  return (
                    <li key={thread.id}>
                      <Link className="remi-threads__item" href={`/remi/${thread.id}`} aria-current={current ? "page" : undefined}
                        onClick={onPick}>
                        <span className="remi-threads__line">
                          <span className="remi-threads__name">{thread.title || t("remi.threads.untitled")}</span>
                          <time className="remi-threads__date" dateTime={thread.updatedAt}>{formatListDate(thread.updatedAt)}</time>
                        </span>
                        {thread.preview && <span className="remi-threads__preview">{thread.preview}</span>}
                        {current && <span className="sr-only">{t("remi.threads.current")}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
    </div>
  );
}
