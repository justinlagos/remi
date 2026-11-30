"use client";

import Link from "next/link";
import { useRef, type ReactNode, type Ref } from "react";
import { t } from "@/messages/en";
import { WithTooltip } from "./primitives/tooltip";
import { ButtonLink, Icon, type IconName } from "./ui";

/**
 * The header every signed-in screen starts with: an optional way back, the screen's h1, an
 * optional line under it, and an optional action at the end. One pattern, so each screen reads
 * the same way.
 */
export function PageHeader({ title, back, lead, actions, titleRef }: {
  title: ReactNode; back?: string; lead?: ReactNode; actions?: ReactNode; titleRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <header className="page-header">
      {back && (
        <WithTooltip label={t("common.back")}>
          <Link href={back} className="icon-btn page-header__back" aria-label={t("common.back")}><Icon name="back" /></Link>
        </WithTooltip>
      )}
      <div className="page-header__text">
        <h1 className="title-screen" ref={titleRef} tabIndex={titleRef ? -1 : undefined}>{title}</h1>
        {lead && <p className="page-header__lead">{lead}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}

/**
 * The one search field: a magnifier, the query, and a clear button once there is something to
 * clear. Its label is visually hidden; the placeholder says what can be searched.
 */
export function SearchField({ id, placeholder, value, onValue }: { id: string; placeholder: string; value: string; onValue: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="search" role="search">
      <label className="sr-only" htmlFor={id}>{t("common.search")}</label>
      <span className="search__icon" aria-hidden="true"><Icon name="search" /></span>
      <input ref={input} id={id} className="input search__input" type="search" placeholder={placeholder} value={value}
        autoComplete="off" spellCheck={false} enterKeyHint="search" onChange={(event) => onValue(event.target.value)} />
      {value && (
        <button type="button" className="search__clear" aria-label={t("common.clear")}
          onClick={() => { onValue(""); input.current?.focus(); }}>
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}

/** Nothing to show yet, or nothing matches: what this is, and the next thing to do. */
export function EmptyState({ icon, title, body, action }: {
  icon: IconName; title: string; body?: string; action?: { href: string; label: string; icon?: IconName };
}) {
  return (
    <div className="empty">
      <span className="empty__mark" aria-hidden="true"><Icon name={icon} size={24} /></span>
      <div className="empty__text">
        <p className="empty__title">{title}</p>
        {body && <p>{body}</p>}
      </div>
      {action && <ButtonLink href={action.href} variant="secondary" size="sm">{action.icon && <Icon name={action.icon} />}{action.label}</ButtonLink>}
    </div>
  );
}

/** Placeholder rows shaped like the list that is loading: a mark, two lines, a figure. */
export function RowsSkeleton({ count = 4, figure = true, label = t("common.loading") }: { count?: number; figure?: boolean; label?: string }) {
  return (
    <div className="rows-skeleton" role="status" aria-label={label}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rows-skeleton__row">
          <span className="skeleton rows-skeleton__mark" />
          <span className="rows-skeleton__lines">
            <span className="skeleton rows-skeleton__line" />
            <span className="skeleton rows-skeleton__line rows-skeleton__line--short" />
          </span>
          {figure && <span className="skeleton rows-skeleton__figure" />}
        </div>
      ))}
    </div>
  );
}
