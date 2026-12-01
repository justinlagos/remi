"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useSession } from "@/components/session";
import { Button, Chevron, ErrorMark, Icon } from "@/components/ui";
import { api } from "@/lib/api";
import { t } from "@/messages/en";
import { ShellIcon, type ShellIconName } from "./icons";

export type Entry = { href: string; title: string; meta: string; icon: ReactNode };

/** A list of places to go: an icon, a title, a line about it and a chevron. */
export function EntryList({ entries }: { entries: Entry[] }) {
  return (
    <ul className="card card--list profile-entries">
      {entries.map((entry) => (
        <li key={entry.href}>
          <Link href={entry.href} className="list-item profile-entry">
            <span className="profile-entry__mark" aria-hidden="true">{entry.icon}</span>
            <span className="list-item__body">
              <span className="list-item__title">{entry.title}</span>
              <span className="list-item__meta">{entry.meta}</span>
            </span>
            <span className="profile-entry__chevron"><Chevron /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export type Tone = "done" | "progress" | "attention" | "failed" | "neutral";

/** A dot and its label, the same as a transfer status (never colour alone). */
export function StatusTag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className="status" data-tone={tone}><span className="status__label">{children}</span></span>;
}

/** A setting: what it is, its state, a line about it and the action that changes it. */
export function Setting({ id, icon, title, status, body, action, children }: {
  id: string; icon: ShellIconName; title: string; status: ReactNode; body: ReactNode; action?: ReactNode; children?: ReactNode;
}) {
  return (
    <section className="card profile-setting" aria-labelledby={id}>
      <div className="profile-setting__head">
        <span className="profile-entry__mark" aria-hidden="true"><ShellIcon name={icon} /></span>
        <div className="profile-setting__text">
          <h2 id={id} className="profile-setting__title">{title}</h2>
          {status}
        </div>
        {action && <div className="profile-setting__action">{action}</div>}
      </div>
      <p>{body}</p>
      {children}
    </section>
  );
}

/** Country name from its ISO code, in the app's language; the code itself if unknown. */
export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(["en-GB"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Log out at the foot of Profile: the same as the account menu's, with its failure shown. */
export function LogoutButton() {
  const { signedOut } = useSession();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    setBusy(true);
    setFailed(false);
    try {
      await api.logout();
      // The session gate sees the signed-out state and opens /login.
      signedOut();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="stack stack--sm">
      {failed && <p className="field__error" role="alert"><ErrorMark /><span>{t("nav.logoutFailed")}</span></p>}
      <div><Button variant="negative-soft" loading={busy} onClick={logout}><Icon name="logout" />{t(busy ? "nav.loggingOut" : "nav.logout")}</Button></div>
    </div>
  );
}
