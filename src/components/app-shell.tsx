"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api, apiMode, type Session } from "@/lib/api";
import { initials } from "@/lib/format";
import { t } from "@/messages/en";
import { Logo, LogoSymbol } from "./logo";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./primitives/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "./primitives/sheet";
import { useSession } from "./session";
import { ButtonLink, Icon } from "./ui";

const NAV = [
  { href: "/home", label: t("nav.home"), icon: "home" },
  { href: "/transactions", label: t("nav.transactions"), icon: "activity" },
  { href: "/recipients", label: t("nav.recipients"), icon: "people" },
] as const;

/**
 * The signed-in shell.
 * - 1160px and wider: a full-height navigation column (lockup, Send money, the links, and the
 *   account at the foot), sticky while the page scrolls.
 * - 840 to 1159px: a top bar with a menu button that opens the same links as a sheet.
 * - Below 840px: a top bar and bottom navigation.
 * The account menu lives at the foot of the column on wide screens and at the end of the top bar
 * otherwise; only one of them is ever shown.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The sheet is tied to the route it was opened on, so following a link closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);
  const { state } = useSession();
  const user = state.status === "authenticated" ? state.session.user : null;
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const demo = apiMode === "mock" && <span className="demo-flag">{t("common.demo")}</span>;
  const navList = (
    <ul className="nav-list">
      {NAV.map((item) => (
        <li key={item.href}>
          <Link className="nav-link" href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined}>
            <Icon name={item.icon} />{item.label}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="shell">
      <a className="skip-link" href="#content">{t("nav.skip")}</a>
      <aside className="sidebar">
        <div className="sidebar__inner">
          <Link href="/home" className="brand-link sidebar__brand"><Logo height={28} /></Link>
          <ButtonLink href="/send" block><Icon name="out" />{t("nav.send")}</ButtonLink>
          <nav aria-label="Main">{navList}</nav>
          <div className="sidebar__foot">
            {demo}
            {user && <AccountMenu key={pathname} user={user} placement="sidebar" />}
          </div>
        </div>
      </aside>
      <div className="shell__main">
        <header className="topbar">
          {/* 840 to 1159px: the navigation opens as a sheet from the left. */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button type="button" className="icon-btn topbar__menu" aria-label={t("nav.menu")}><Icon name="menu" /></button>
            </SheetTrigger>
            <SheetContent side="left" className="nav-sheet" aria-describedby={undefined}>
              <SheetTitle className="sr-only">{t("nav.menuTitle")}</SheetTitle>
              <div className="nav-sheet__head">
                <Link href="/home" className="brand-link"><Logo height={28} /></Link>
                <SheetClose asChild>
                  <button type="button" className="icon-btn" aria-label={t("nav.close")}><Icon name="close" /></button>
                </SheetClose>
              </div>
              <nav aria-label="Main">{navList}</nav>
            </SheetContent>
          </Sheet>
          <Link href="/home" className="brand-link topbar__brand">
            <Logo height={24} className="brand--wide" />
            <LogoSymbol size={32} className="brand--narrow" />
          </Link>
          <div className="topbar__end">
            {demo}
            <ButtonLink href="/send" size="sm" className="topbar__send">{t("nav.send")}</ButtonLink>
            {user && <AccountMenu key={pathname} user={user} placement="topbar" />}
          </div>
        </header>
        <main id="content" className={pathname === "/home" ? "content content--wide" : "content"}>{children}</main>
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

/**
 * Who is signed in, and Log out. In the sidebar the trigger shows the avatar and name; in the
 * top bar, the avatar alone. Log out keeps the menu open while it runs, so a failure can be read.
 */
function AccountMenu({ user, placement }: { user: Session["user"]; placement: "sidebar" | "topbar" }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { signedOut } = useSession();
  const sidebar = placement === "sidebar";

  async function logout() {
    setBusy(true);
    setFailed(false);
    try {
      await api.logout();
      // The session gate sees the signed-out state, unmounts every screen and opens /login.
      signedOut();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <DropdownMenu onOpenChange={(open) => { if (!open) setFailed(false); }}>
      <DropdownMenuTrigger asChild>
        {/* The name starts with "Account" and includes what is on screen (WCAG 2.5.3). */}
        <button type="button" className={sidebar ? "account-trigger" : "account-trigger account-trigger--compact"}>
          <span className="sr-only">{t("nav.account")} </span>
          <span className="avatar avatar--sm avatar--accent">{initials(user.name)}</span>
          {sidebar && (
            <>
              <span className="account-trigger__name">{user.name}</span>
              <svg className="account-trigger__icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 6.5L8 3.5l3 3M5 9.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={sidebar ? "top" : "bottom"} align={sidebar ? "start" : "end"} className="account-menu">
        <DropdownMenuLabel className="account-menu__who">
          <span className="avatar avatar--sm avatar--accent" aria-hidden="true">{initials(user.name)}</span>
          <span className="account-menu__text">
            <span className="account__name">{user.name}</span>
            <span className="account__email">{user.email}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {failed && <p className="field__error account-menu__error" role="alert">{t("nav.logoutFailed")}</p>}
        <DropdownMenuItem tone="negative" aria-busy={busy || undefined}
          onSelect={(event) => { event.preventDefault(); if (!busy) void logout(); }}>
          {busy ? <span className="btn__spinner" aria-hidden="true" /> : <Icon name="logout" />}
          {t(busy ? "nav.loggingOut" : "nav.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
