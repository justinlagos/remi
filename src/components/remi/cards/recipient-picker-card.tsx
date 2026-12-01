"use client";

import Link from "next/link";
import { Avatar, Icon } from "@/components/ui";
import { RowsSkeleton } from "@/components/page";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { CardError, CardFrame } from "../card-frame";
import { useThread } from "../thread-state";

/**
 * Saved recipients to choose from: name with the verified-name mark, bank or network, masked
 * account and currency. Choosing one sends it as the reply. "Add someone new" hands off to the
 * add recipient screen.
 */
export function RecipientPickerCard({ recipientIds, allowAdd, answer }: { recipientIds: string[]; allowAdd: boolean; answer: string | null }) {
  const { send, busy, threadId } = useThread();
  const query = useQuery(async () => {
    const all = await api.getRecipients();
    return recipientIds.map((id) => all.find((recipient) => recipient.id === id)).filter((recipient) => recipient !== undefined);
  }, [recipientIds]);
  const answered = answer !== null;
  const back = threadId ? `?next=${encodeURIComponent(`/remi/${threadId}`)}` : "";

  if (query.error) return <CardError error={query.error} onRetry={query.reload} />;
  return (
    <CardFrame label={t("remi.picker.label")} className="remi-card--list">
      {!query.data ? <RowsSkeleton count={Math.min(3, Math.max(1, recipientIds.length))} figure={false} label={t("remi.picker.loading")} />
        : query.data.length === 0 ? <p className="remi-card__note">{t("remi.picker.none")}</p>
          : (
            <ul className="remi-picker">
              {query.data.map((recipient) => {
                const chosen = answered && answer.trim().toLowerCase() === recipient.name.toLowerCase();
                const inactive = answered || busy;
                return (
                  <li key={recipient.id}>
                    <button type="button" className="list-item remi-picker__item" data-chosen={chosen || undefined}
                      aria-disabled={inactive || undefined}
                      onClick={() => { if (!inactive) void send(recipient.name, `recipient:${recipient.id}`); }}>
                      <Avatar name={recipient.name} accent />
                      <span className="list-item__body">
                        <span className="remi-picker__name">
                          <span className="list-item__title">{recipient.name}</span>
                          {recipient.verifiedName && (
                            <span className="remi-verified" title={t("remi.picker.verified")}>
                              <Icon name="check" size={16} /><span className="sr-only">{t("remi.picker.verified")}</span>
                            </span>
                          )}
                        </span>
                        <span className="list-item__meta">{t("remi.picker.meta", { bank: recipient.bankName, ending: recipient.accountEnding, currency: recipient.currency })}</span>
                      </span>
                      {chosen && <span className="remi-picker__chosen">{t("remi.picker.chosen")}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
      {allowAdd && (
        <div className="remi-card__foot">
          <Link className="remi-link" href={`/recipients/new${back}`}><Icon name="plus" />{t("remi.picker.add")}</Link>
        </div>
      )}
    </CardFrame>
  );
}
