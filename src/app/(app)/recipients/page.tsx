"use client";

import Link from "next/link";
import { useState } from "react";
import { VerifiedMark, accountLine, payoutLabel } from "@/components/account";
import { RemiMark } from "@/components/remi/remi-mark";
import { EmptyState, PageHeader, RowsSkeleton, SearchField } from "@/components/page";
import { Avatar, ButtonLink, Chevron, ErrorState, Icon } from "@/components/ui";
import { api, type Recipient } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/**
 * Saved recipients: who they are (name, and a check when the account name was verified), where
 * the money goes (bank or network, masked account, currency) and how they receive it, in one
 * quiet line each. Each row opens the recipient; the round button sends to them. At the end, a
 * way to add someone by telling Remi.
 */
export default function RecipientsPage() {
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const query = useQuery(() => api.getRecipients(term), [term]);
  const count = !term.trim() && query.data ? query.data.length : null;
  return (
    <div className="stack stack--lg">
      <PageHeader title={t("recipients.title")}
        lead={count ? t(count === 1 ? "account.recipients.countOne" : "account.recipients.count", { count }) : undefined}
        actions={<ButtonLink href="/recipients/new" variant="secondary" size="sm"><Icon name="plus" />{t("recipients.add")}</ButtonLink>} />
      <SearchField id="rcp-search" placeholder={t("recipients.searchPlaceholder")} value={search} onValue={setSearch} />
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} />
        : !query.data ? <div className="card card--list"><RowsSkeleton count={5} figure={false} /></div>
          : query.data.length === 0 ? (term.trim()
            ? <EmptyState icon="search" title={t("recipients.empty")} body={t("recipients.emptyBody")} />
            : <EmptyState icon="people" title={t("recipients.none")} body={t("recipients.noneBody")} action={{ href: "/recipients/new", label: t("recipients.add"), icon: "plus" }} />)
            : <div className="card card--list"><ul className="enter">{query.data.map((recipient) => <RecipientRow key={recipient.id} recipient={recipient} />)}</ul></div>}
      {!term.trim() && query.data && (
        <Link href="/remi/new" className="acct-ask">
          <RemiMark />
          <span className="acct-ask__text">
            <span className="acct-ask__title">{t("account.recipients.askTitle")}</span>
            <span className="acct-ask__body">{t("account.recipients.askBody")}</span>
          </span>
          <Chevron />
        </Link>
      )}
    </div>
  );
}

function RecipientRow({ recipient }: { recipient: Recipient }) {
  return (
    <li className="acct-recipient">
      <Link className="list-item acct-recipient__open" href={`/recipients/${encodeURIComponent(recipient.id)}`}>
        <Avatar name={recipient.name} accent />
        <span className="list-item__body">
          <span className="list-item__title acct-recipient__name"><span>{recipient.name}</span>{recipient.verifiedName && <VerifiedMark compact />}</span>
          <span className="list-item__meta">{accountLine(recipient)}</span>
          <span className="acct-tags acct-tags--quiet">
            <span className="acct-tag" data-payout={recipient.payoutType}>{payoutLabel(recipient)}</span>
            {recipient.nickname && <span className="acct-tag acct-tag--nickname">{recipient.nickname}</span>}
          </span>
        </span>
      </Link>
      <Link className="btn btn--secondary btn--sm acct-recipient__send" href={`/send?recipient=${encodeURIComponent(recipient.id)}`}
        aria-label={t("account.recipients.send", { name: recipient.name })}>
        <Icon name="out" /><span className="acct-recipient__send-label">{t("account.recipients.sendShort")}</span>
      </Link>
    </li>
  );
}
