"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { SimulatedBadge } from "@/components/pay/simulated-badge";
import { Button, Icon } from "@/components/ui";
import { adminApi } from "@/lib/api";
import { initials } from "@/lib/format";
import { t, type MessageKey } from "@/messages/en";
import { AdminIcon, type AdminIconName } from "./icons";
import { ADMIN_HOME, useAdminSession } from "./session";

const NAV: Array<{ href: string; label: MessageKey; icon: AdminIconName }> = [
  { href: ADMIN_HOME, label: "admin.nav.overview", icon: "overview" },
  { href: "/admin/users", label: "admin.nav.users", icon: "users" },
  { href: "/admin/transactions", label: "admin.nav.transactions", icon: "transactions" },
  { href: "/admin/conversations", label: "admin.nav.conversations", icon: "conversations" },
  { href: "/admin/outbox", label: "admin.nav.outbox", icon: "outbox" },
  { href: "/admin/providers", label: "admin.nav.providers", icon: "providers" },
];

/**
 * The admin desktop layout. From 1024px a full-height column on the left: the lockup with
 * "Admin", the six sections, and at its foot the Simulated badge, who is signed in and Log out.
 * Below 1024px the same pieces sit in a bar across the top, the sections on a row of their own.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { state, signedOut } = useAdminSession();
  const admin = state.status === "authenticated" ? state.session : null;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const isCurrent = (href: string) => (href === ADMIN_HOME ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  async function logout() {
    setBusy(true);
    setFailed(false);
    try {
      await adminApi.adminLogout();
      // The gate sees the signed-out state and opens the admin sign-in.
      signedOut();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="admin">
      <a className="skip-link" href="#admin-content">{t("nav.skip")}</a>
      <header className="admin-sidebar">
        <div className="admin-sidebar__inner">
        <div className="admin-sidebar__brand">
          <Link href={ADMIN_HOME} className="brand-link" aria-label={t("admin.shell.home")}><Logo height={24} /></Link>
          <span className="admin-tag">{t("admin.shell.tag")}</span>
        </div>
        <nav className="admin-sidebar__nav" aria-label={t("admin.nav.label")}>
          <ul className="admin-nav">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link className="admin-nav__link" href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined}>
                  <AdminIcon name={item.icon} />{t(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="admin-sidebar__foot">
          <SimulatedBadge />
          {admin && (
            <div className="admin-who">
              <span className="avatar avatar--sm avatar--accent" aria-hidden="true">{initials(admin.name)}</span>
              <span className="admin-who__text">
                <span className="sr-only">{t("admin.shell.signedInAs")} </span>
                <span className="admin-who__name">{admin.name}</span>
                <span className="admin-who__email">{admin.email}</span>
              </span>
            </div>
          )}
          <Button variant="neutral" size="sm" className="admin-logout" loading={busy} onClick={logout}>
            {!busy && <Icon name="logout" />}{t(busy ? "admin.shell.loggingOut" : "admin.shell.logout")}
          </Button>
          {failed && <p className="field__error admin-sidebar__error" role="alert">{t("admin.shell.logoutFailed")}</p>}
        </div>
        </div>
      </header>
      <main id="admin-content" className="admin-main" tabIndex={-1}>{children}</main>
    </div>
  );
}
