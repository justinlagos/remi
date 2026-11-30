"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar, ButtonLink, Chevron, ErrorState, Icon, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

export default function RecipientsPage() {
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const query = useQuery(() => api.getRecipients(term), [term]);
  return (
    <div className="stack stack--lg">
      <div className="page-head">
        <h1 className="title-screen">{t("recipients.title")}</h1>
        <ButtonLink href="/recipients/new" variant="secondary"><Icon name="plus" />{t("recipients.add")}</ButtonLink>
      </div>
      <div>
        <label className="sr-only" htmlFor="rcp-search">{t("common.search")}</label>
        <input id="rcp-search" className="input" type="search" placeholder={t("recipients.searchPlaceholder")} value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : !query.data ? <Skeleton count={4} /> :
        query.data.length === 0 ? <p className="panel">{t(term.trim() ? "recipients.empty" : "recipients.none")}</p> : (
          <div className="card card--list"><ul className="enter">
            {query.data.map((recipient) => (
              <li key={recipient.id}>
                <Link className="list-item" href={`/send?recipient=${recipient.id}`}>
                  <Avatar name={recipient.name} accent />
                  <span className="list-item__body">
                    <span className="list-item__title">{recipient.name}</span>
                    <span className="caption">{recipient.bankName} {t("recipients.ending", { ending: recipient.accountEnding })} · {recipient.currency}</span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul></div>
        )}
    </div>
  );
}
