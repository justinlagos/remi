"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ErrorState, Skeleton } from "@/components/ui";
import { adminApi, isUnauthenticated } from "@/lib/api";
import type { AdminSession } from "@/lib/api/admin";
import { safeNextPath } from "@/lib/safe-redirect";
import { t } from "@/messages/en";

export type AdminSessionState =
  | { status: "loading" }
  | { status: "authenticated"; session: AdminSession }
  /** `returnHere` is false after a deliberate log out, so sign-in does not come back to this page. */
  | { status: "unauthenticated"; returnHere: boolean }
  | { status: "error"; error: Error };

type AdminSessionValue = {
  state: AdminSessionState;
  retry: () => void;
  /** Adopt the session a completed sign-in returned, without another request. */
  signedIn: (session: AdminSession) => void;
  signedOut: () => void;
};

const AdminSessionContext = createContext<AdminSessionValue | null>(null);

export const ADMIN_HOME = "/admin";
export const ADMIN_LOGIN = "/admin/login";

/** Where to go after signing in: an admin page from `next`, never the sign-in page itself, else the overview. */
export function adminNextPath(next: string | null | undefined): string {
  const path = safeNextPath(next);
  if (!path) return ADMIN_HOME;
  const pathname = path.split(/[?#]/)[0]!;
  const isAdmin = pathname === ADMIN_HOME || pathname.startsWith(`${ADMIN_HOME}/`);
  const isLogin = pathname === ADMIN_LOGIN || pathname.startsWith(`${ADMIN_LOGIN}/`);
  return isAdmin && !isLogin ? path : ADMIN_HOME;
}

/**
 * The answer to the admin session check, for the admin pages only. It is separate from the
 * customer's session: a demo can be signed in as both in one tab. The cookie (or, in the mock,
 * the flag) is never read here; only the backend's answer is.
 */
export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminSessionState>({ status: "loading" });
  const latest = useRef(0);

  const check = useCallback(() => {
    const run = ++latest.current;
    Promise.resolve().then(() => adminApi.getAdminSession()).then(
      (session) => { if (run === latest.current) setState({ status: "authenticated", session }); },
      (reason: unknown) => {
        if (run !== latest.current) return;
        if (isUnauthenticated(reason)) setState({ status: "unauthenticated", returnHere: true });
        else setState({ status: "error", error: reason instanceof Error ? reason : new Error(t("admin.login.error.generic")) });
      },
    );
  }, []);

  useEffect(() => { check(); }, [check]);

  const value = useMemo<AdminSessionValue>(() => ({
    state,
    retry: () => { setState({ status: "loading" }); check(); },
    signedIn: (session) => { latest.current += 1; setState({ status: "authenticated", session }); },
    signedOut: () => { latest.current += 1; setState({ status: "unauthenticated", returnHere: false }); },
  }), [state, check]);

  return <AdminSessionContext.Provider value={value}>{children}</AdminSessionContext.Provider>;
}

export function useAdminSession(): AdminSessionValue {
  const value = useContext(AdminSessionContext);
  if (!value) throw new Error("useAdminSession must be used inside AdminSessionProvider");
  return value;
}

/** Renders the admin screens for a signed-in admin only; otherwise opens the admin sign-in. */
export function AdminGate({ children }: { children: ReactNode }) {
  const { state, retry } = useAdminSession();
  const router = useRouter();
  const signedOut = state.status === "unauthenticated";
  const returnHere = signedOut && state.returnHere;

  useEffect(() => {
    if (!signedOut) return;
    const here = window.location.pathname + window.location.search;
    router.replace(returnHere && here !== ADMIN_HOME ? `${ADMIN_LOGIN}?next=${encodeURIComponent(here)}` : ADMIN_LOGIN);
  }, [signedOut, returnHere, router]);

  if (state.status === "authenticated") return <>{children}</>;
  if (state.status === "error") return <main className="admin-gate"><ErrorState error={state.error} onRetry={retry} /></main>;
  return <div className="admin-gate"><Skeleton height={48} count={3} label={t("admin.session.checking")} /></div>;
}
