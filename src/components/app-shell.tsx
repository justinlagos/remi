"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, apiMode } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { Avatar, ButtonLink, Icon } from "./ui";

const NAV = [
  { href: "/home", label: t("nav.home"), icon: "home" },
  { href: "/transactions", label: t("nav.transactions"), icon: "list" },
  { href: "/recipients", label: t("nav.recipients"), icon: "people" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The overlay is tied to the route it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);
  const session = useQuery(() => api.getSession(), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpenOn(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <div className="shell">
      <a className="skip-link" href="#content">{t("nav.skip")}</a>
      <aside className="sidebar" id="sidebar" data-open={open}>
        <Link href="/home" className="logo">{t("app.name")}</Link>
        <nav aria-label="Main">
          <ul className="stack" style={{ gap: 4 }}>
            {NAV.map((item) => (
              <li key={item.href}>
                <Link className="nav-link" href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined}>
                  <Icon name={item.icon} />{item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <button className="backdrop" data-open={open} aria-label={t("nav.close")} onClick={() => setOpen(false)} />
      <div className="shell__main">
        <header className="topbar">
          <button className="icon-btn topbar__menu" aria-label={t("nav.menu")} aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(true)}>
            <Icon name="menu" />
          </button>
          <Link href="/home" className="logo topbar__logo" style={{ padding: 0 }}>{t("app.name")}</Link>
          <div className="cluster">
            {apiMode === "mock" && <span className="demo-flag">{t("common.demo")}</span>}
            <ButtonLink href="/send" size="sm">{t("nav.send")}</ButtonLink>
            {session.data && <Avatar name={session.data.user.name} size="sm" accent />}
          </div>
        </header>
        <main id="content" className="content">{children}</main>
      </div>
      <nav className="bottom-nav" aria-label="Main">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined}>
            <Icon name={item.icon} />{item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
