"use client";

import Link from "next/link";
import { TransferRow } from "@/components/account";
import { UNFINISHED } from "@/components/account/status-groups";
import { Avatar } from "@/components/ui";
import { api, type Recipient } from "@/lib/api";
import { firstName } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

const PEOPLE = 4;
const MOVING = 3;

/**
 * Remi's home, under the hello: the people this person pays (one tap asks Remi to pay them, and
 * Remi asks how much) and the transfers that are not finished yet (one tap tracks one). Both come
 * from the backend; nothing here is worked out. A section with nothing to show stays out of the
 * way: no transfers in progress is the normal state and draws nothing.
 */
export function RemiHomePanels({ onAsk, disabled }: { onAsk: (text: string) => void; disabled?: boolean }) {
  return (
    <div className="remi-home">
      <People onAsk={onAsk} disabled={disabled} />
      <Moving />
    </div>
  );
}

function People({ onAsk, disabled }: { onAsk: (text: string) => void; disabled?: boolean }) {
  const query = useQuery(() => api.getRecipients(), []);
  const people = query.data?.slice(0, PEOPLE) ?? [];
  return (
    <section className="remi-home__section" aria-labelledby="remi-home-people">
      <div className="remi-home__head">
        <h3 id="remi-home-people" className="remi-home__title">{t("remi.home.people")}</h3>
        {people.length > 0 && <Link className="remi-home__more" href="/recipients">{t("remi.home.peopleAll")}</Link>}
      </div>
      {query.error ? (
        <Failed text={t("remi.home.peopleFailed")} onRetry={query.reload} />
      ) : !query.data ? (
        <div className="remi-people" role="status" aria-label={t("remi.home.peopleLoading")}>
          {Array.from({ length: PEOPLE }, (_, index) => <span key={index} className="skeleton remi-person__skeleton" />)}
        </div>
      ) : people.length === 0 ? (
        <p className="remi-home__empty">
          {t("remi.home.peopleEmpty")} <Link className="remi-link" href="/recipients/new">{t("remi.home.peopleAdd")}</Link>
        </p>
      ) : (
        <ul className="remi-people">
          {people.map((person) => (
            <li key={person.id}>
              <button type="button" className="remi-person" disabled={disabled}
                onClick={() => onAsk(t("remi.home.pay", { name: person.name }))}>
                <Avatar name={person.name} />
                {/* Read as "Mum: ask Remi to send money to Bisi Example"; the visible name leads it. */}
                <span className="remi-person__name" aria-hidden="true">{shortName(person)}</span>
                <span className="sr-only">{t("remi.home.payLabel", { short: shortName(person), name: person.name })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Moving() {
  const query = useQuery(() => api.getActivities({ statuses: UNFINISHED, size: MOVING }), []);
  const items = query.data?.items ?? [];
  if (query.data && items.length === 0) return null;
  return (
    <section className="remi-home__section" aria-labelledby="remi-home-moving">
      <div className="remi-home__head">
        <h3 id="remi-home-moving" className="remi-home__title">{t("remi.home.moving")}</h3>
        {items.length > 0 && <Link className="remi-home__more" href="/transactions">{t("remi.home.movingAll")}</Link>}
      </div>
      {query.error ? (
        <Failed text={t("remi.home.movingFailed")} onRetry={query.reload} />
      ) : !query.data ? (
        <span className="skeleton remi-home__rows-skeleton" role="status" aria-label={t("remi.home.movingLoading")} />
      ) : (
        <div className="card card--list remi-home__rows"><ul>{items.map((activity) => <TransferRow key={activity.id} activity={activity} />)}</ul></div>
      )}
    </section>
  );
}

function Failed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <p className="remi-home__empty" role="status">
      {text} <button type="button" className="remi-link" onClick={onRetry}>{t("common.retry")}</button>
    </p>
  );
}

/** What the chip says: the nickname the person gave ("Mum"), otherwise the first name. */
function shortName(person: Recipient): string {
  return person.nickname || firstName(person.name);
}
