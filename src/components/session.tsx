"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, isUnauthenticated, type Session } from "@/lib/api";
import { loginPath } from "@/lib/safe-redirect";
import { t } from "@/messages/en";
import { ErrorState, Skeleton } from "./ui";

export type SessionState =
  | { status: "loading" }
  | { status: "authenticated"; session: Session }
  /** `returnHere` is false after a deliberate log out, so login does not come back to this page. */
  | { status: "unauthenticated"; returnHere: boolean }
  | { status: "error"; error: Error };

type SessionContextValue = {
  state: SessionState;
  /** Ask the backend again, showing the loading state meanwhile. */
  retry: () => void;
  /** Adopt the session a successful sign-in returned, without another request. */
  signedIn: (session: Session) => void;
  /** Drop the session after a successful log out. The gate then opens /login. */
  signedOut: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Holds the answer to `GET /session` for the whole app. It is the only thing the frontend
 * knows about being signed in: the session cookie itself is HTTP-only and never read here.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const latest = useRef(0);

  const check = useCallback(() => {
    const run = ++latest.current;
    Promise.resolve().then(() => api.getSession()).then(
      (session) => { if (run === latest.current) setState({ status: "authenticated", session }); },
      (reason: unknown) => {
        if (run !== latest.current) return;
        if (isUnauthenticated(reason)) setState({ status: "unauthenticated", returnHere: true });
        else setState({ status: "error", error: reason instanceof Error ? reason : new Error(t("auth.error.generic")) });
      },
    );
  }, []);

  useEffect(() => { check(); }, [check]);

  const value = useMemo<SessionContextValue>(() => ({
    state,
    retry: () => { setState({ status: "loading" }); check(); },
    signedIn: (session) => { latest.current += 1; setState({ status: "authenticated", session }); },
    signedOut: () => { latest.current += 1; setState({ status: "unauthenticated", returnHere: false }); },
  }), [state, check]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}

/**
 * Renders its children only for a signed-in user. When `GET /session` answers 401 it
 * sends the browser to /login with the current page as `next`.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const { state, retry } = useSession();
  const router = useRouter();
  const signedOut = state.status === "unauthenticated";
  const returnHere = signedOut && state.returnHere;

  useEffect(() => {
    if (signedOut) router.replace(loginPath(returnHere ? window.location.pathname + window.location.search : null));
  }, [signedOut, returnHere, router]);

  if (state.status === "authenticated") return <>{children}</>;
  if (state.status === "error") return <main className="gate"><ErrorState error={state.error} onRetry={retry} /></main>;
  return <div className="gate"><Skeleton height={48} count={3} label={t("session.checking")} /></div>;
}
