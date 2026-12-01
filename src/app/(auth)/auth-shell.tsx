"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { useSession } from "@/components/session";
import { Rhythm, Skeleton } from "@/components/ui";
import { SimulatedBadge } from "@/components/pay/simulated-badge";
import { afterSignInPath } from "@/components/onboarding/steps";
import { api, type AuthChallenge, type AuthResult } from "@/lib/api";
import type { AuthLock } from "@/lib/auth-errors";
import { safeNextPath } from "@/lib/safe-redirect";
import { t } from "@/messages/en";

type AuthFlow = {
  /** The one-time code step in progress, kept in memory only so it never reaches the URL. */
  challenge: AuthChallenge | null;
  clearChallenge: () => void;
  /** Swap in the challenge a resend returned (same id, maybe another method). */
  replaceChallenge: (challenge: AuthChallenge) => void;
  /** True while the codes being asked for are a sign-up's (email, then phone). */
  signUp: boolean;
  /** Act on the answer to a login, register or code call. */
  proceed: (result: AuthResult, verifyHref: string, options?: { signUp?: boolean }) => void;
};

const AuthFlowContext = createContext<AuthFlow | null>(null);

export function useAuthFlow(): AuthFlow {
  const value = useContext(AuthFlowContext);
  if (!value) throw new Error("useAuthFlow must be used inside the (auth) layout");
  return value;
}

/** The `next` query value, if it is a safe path, as a suffix for links between auth screens. */
export function useNextSuffix(): string {
  const next = safeNextPath(useSearchParams().get("next"));
  return next ? `?next=${encodeURIComponent(next)}` : "";
}

/**
 * Signed-out screens: one centred column. From 960px the page splits in two: a Midnight brand
 * panel (reversed lockup, the brand line and the directional rhythm, four bars on the R's angle)
 * fills the left half, and the form is centred in the right half at a comfortable measure.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  const { state, signedIn } = useSession();
  const router = useRouter();
  const [challenge, setChallenge] = useState<AuthChallenge | null>(null);
  const [signUp, setSignUp] = useState(false);
  const isSignedIn = state.status === "authenticated";

  // Covers both a fresh sign-in (or sign-up) and a signed-in user opening an auth screen: onboarding
  // while a required step is unfinished, otherwise `next` or Remi. If the onboarding state cannot be
  // loaded the user carries on; the backend still asks for a PIN before any payment.
  useEffect(() => {
    if (!isSignedIn) return;
    let current = true;
    const next = new URLSearchParams(window.location.search).get("next");
    api.getOnboarding().catch(() => null).then((onboarding) => { if (current) router.replace(afterSignInPath(onboarding, next)); });
    return () => { current = false; };
  }, [isSignedIn, router]);

  const flow = useMemo<AuthFlow>(() => ({
    challenge,
    signUp,
    clearChallenge: () => setChallenge(null),
    replaceChallenge: setChallenge,
    proceed: (result, verifyHref, options) => {
      if (options?.signUp !== undefined) setSignUp(options.signUp);
      if (result.status === "AUTHENTICATED") { setChallenge(null); signedIn(result.session); return; }
      // A second code (a sign-up's phone code after its email code) replaces the first on the same screen.
      const sameScreen = challenge !== null && window.location.pathname === verifyHref.split("?")[0];
      setChallenge(result);
      if (!sameScreen) router.push(verifyHref);
    },
  }), [challenge, signUp, router, signedIn]);

  return (
    <div className="auth">
      <header className="auth__header">
        <div className="auth__top">
          <Logo height={32} className="auth__brand--primary" />
          <Logo height={32} colourway="reversed" className="auth__brand--reversed" />
          <SimulatedBadge />
        </div>
        <div className="auth__statement">
          <p className="auth__line">{t("auth.panel.line")}</p>
          <p className="auth__lead">{t("auth.panel.lead")}</p>
        </div>
        <Rhythm className="auth__rhythm" />
      </header>
      <div className="auth__column">
        <main className="auth__main">
          {state.status === "loading" || isSignedIn
            ? <Skeleton height={48} count={3} label={t("session.checking")} />
            : <AuthFlowContext.Provider value={flow}>{children}</AuthFlowContext.Provider>}
        </main>
      </div>
    </div>
  );
}

const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/**
 * Shown instead of a form once the backend has locked log in (423). Says why, when to try
 * again and what to do if it was not them. `action` is the way back to a usable form.
 */
export function LockedNotice({ lock, action }: { lock: AuthLock; action: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <div className="stack stack--lg">
      <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("auth.locked.title")}</h1>
      <div className="form-error stack">
        <p>{t("auth.locked.body")}</p>
        <p className="bold">{lock.until ? t("auth.locked.until", { time: timeFormat.format(new Date(lock.until)) }) : t("auth.locked.later")}</p>
        {/* TODO: link to the support page once it exists. */}
        <p>{t("auth.locked.notYou")}</p>
      </div>
      {action}
    </div>
  );
}

/** "Question? Link" line under a form. */
export function AuthSwitch({ question, href, label }: { question: string; href: string; label: string }) {
  return <p className="body-large">{question} <Link className="text-link" href={href}>{label}</Link></p>;
}
