"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState, PageHeader, RowsSkeleton, SearchField } from "@/components/page";
import { Avatar, ButtonLink, Chevron, ErrorState, Icon } from "@/components/ui";
import { api } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

export default function RecipientsPage() {
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const query = useQuery(() => api.getRecipients(term), [term]);
  return (
    <div className="stack stack--lg">
      <PageHeader title={t("recipients.title")}
        actions={<ButtonLink href="/recipients/new" variant="secondary"><Icon name="plus" />{t("recipients.add")}</ButtonLink>} />
      <SearchField id="rcp-search" placeholder={t("recipients.searchPlaceholder")} value={search} onValue={setSearch} />
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} />
        : !query.data ? <div className="card card--list"><RowsSkeleton count={5} figure={false} /></div>
          : query.data.length === 0 ? (term.trim()
            ? <EmptyState icon="search" title={t("recipients.empty")} body={t("recipients.emptyBody")} />
            : <EmptyState icon="people" title={t("recipients.none")} body={t("recipients.noneBody")} action={{ href: "/recipients/new", label: t("recipients.add"), icon: "plus" }} />)
            : (
              <div className="card card--list"><ul className="enter">
                {query.data.map((recipient) => (
                  <li key={recipient.id}>
                    <Link className="list-item" href={`/send?recipient=${recipient.id}`}>
                      <Avatar name={recipient.name} accent />
                      <span className="list-item__body">
                        <span className="list-item__title">{recipient.name}</span>
                        <span className="list-item__meta">{recipient.bankName} {t("recipients.ending", { ending: recipient.accountEnding })} · {recipient.currency}</span>
                      </span>
                      <span className="list-item__hint">{t("recipients.sendTo")}</span>
                      <Chevron />
                    </Link>
                  </li>
                ))}
              </ul></div>
            )}
    </div>
  );
}
