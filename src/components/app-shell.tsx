"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, apiMode, type Session } from "@/lib/api";
import { initials } from "@/lib/format";
import { t } from "@/messages/en";
import { Logo, LogoSymbol } from "./logo";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "./primitives/sheet";
import { useSession } from "./session";
import { Button, ButtonLink, Icon } from "./ui";

const NAV = [
  { href: "/home", label: t("nav.home"), icon: "home" },
  { href: "/transactions", label: t("nav.transactions"), icon: "activity" },
  { href: "/recipients", label: t("nav.recipients"), icon: "people" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The overlay is tied to the route it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);
  const { state } = useSession();
  const user = state.status === "authenticated" ? state.session.user : null;
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(href + "/");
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
        <Link href="/home" className="brand-link"><Logo height={28} /></Link>
        <nav aria-label="Main">{navList}</nav>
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
          {/* Below 1160px the sidebar is hidden, so the top bar carries the logo: the lockup, or the symbol on narrow screens. */}
          <Link href="/home" className="brand-link topbar__brand">
            <Logo height={24} className="brand--wide" />
            <LogoSymbol size={32} className="brand--narrow" />
          </Link>
          <div className="cluster">
            {apiMode === "mock" && <span className="demo-flag">{t("common.demo")}</span>}
            <ButtonLink href="/send" size="sm" className="topbar__send">{t("nav.send")}</ButtonLink>
            {user && <AccountMenu key={pathname} user={user} />}
          </div>
        </header>
        {/* Home follows the illustrative dashboard: wider, so the summary and recent activity can sit side by side. */}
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

/** The avatar in the top bar: opens a small panel with who is signed in and "Log out". */
function AccountMenu({ user }: { user: Session["user"] }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { signedOut } = useSession();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, [open]);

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
    <div className="account" ref={root}>
      {/* The name comes from the content ("Account" plus the visible initials) so it includes what is on screen (WCAG 2.5.3). */}
      <button ref={button} type="button" className="account__button" aria-expanded={open} aria-controls="account-menu"
        onClick={() => setOpen((value) => !value)}>
        <span className="sr-only">{t("nav.account")} </span>
        <span className="avatar avatar--sm avatar--accent">{initials(user.name)}</span>
      </button>
      {open && (
        <div id="account-menu" className="account__menu">
          <div>
            <p className="account__name">{user.name}</p>
            <p className="account__email">{user.email}</p>
          </div>
          {failed && <p className="field__error" role="alert">{t("nav.logoutFailed")}</p>}
          <Button variant="neutral" size="sm" loading={busy} onClick={logout}>{t(busy ? "nav.loggingOut" : "nav.logout")}</Button>
        </div>
      )}
    </div>
  );
}
