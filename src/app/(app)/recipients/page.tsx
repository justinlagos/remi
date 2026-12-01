"use client";

import Link from "next/link";
import { useState } from "react";
import { RecipientTags, accountLine } from "@/components/account";
import { EmptyState, PageHeader, RowsSkeleton, SearchField } from "@/components/page";
import { Avatar, ButtonLink, Chevron, ErrorState, Icon } from "@/components/ui";
import { api, type Recipient } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/**
 * Saved recipients: name, the bank or mobile money network with the masked account, how they
 * receive money, the nickname and whether the account name was checked. Each row opens the
 * recipient; Send starts a transfer to them.
 */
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
            : <div className="card card--list"><ul className="enter">{query.data.map((recipient) => <RecipientRow key={recipient.id} recipient={recipient} />)}</ul></div>}
    </div>
  );
}

function RecipientRow({ recipient }: { recipient: Recipient }) {
  return (
    <li className="acct-recipient">
      <Link className="list-item acct-recipient__open" href={`/recipients/${encodeURIComponent(recipient.id)}`}>
        <Avatar name={recipient.name} accent />
        <span className="list-item__body">
          <span className="list-item__title">{recipient.name}</span>
          <span className="list-item__meta">{accountLine(recipient)}</span>
          <RecipientTags recipient={recipient} />
        </span>
        <Chevron />
      </Link>
      <Link className="btn btn--secondary btn--sm acct-recipient__send" href={`/send?recipient=${encodeURIComponent(recipient.id)}`}
        aria-label={t("account.recipients.send", { name: recipient.name })}>
        <Icon name="out" /><span className="acct-recipient__send-label">{t("account.recipients.sendShort")}</span>
      </Link>
    </li>
  );
}
