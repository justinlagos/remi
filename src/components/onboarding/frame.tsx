"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, Suspense, useContext, useEffect, useState, type ReactNode } from "react";
import { Logo, LogoSymbol } from "@/components/logo";
import { Icon, Skeleton, Stepper } from "@/components/ui";
import { t, type MessageKey } from "@/messages/en";
import { KycCaptureProvider } from "./kyc-capture";
import { backPathFor, stepIndexFor } from "./steps";
import { useReturnPath } from "./use-onboarding";

const STEP_LABELS: MessageKey[] = ["onboarding.step.pin", "onboarding.step.mfa", "onboarding.step.kyc", "onboarding.step.remi"];
const HEADER_TITLES: MessageKey[] = ["onboarding.header.pin", "onboarding.header.mfa", "onboarding.header.kyc", "onboarding.header.remi"];

/** Lets a screen take the way back away while leaving would lose something shown once. */
const LockContext = createContext<(locked: boolean) => void>(() => undefined);

/** While `locked`, the header has no back or close: the recovery codes are shown only once. */
export function useLockNavigation(locked: boolean) {
  const setLocked = useContext(LockContext);
  useEffect(() => {
    setLocked(locked);
    return () => setLocked(false);
  }, [locked, setLocked]);
}

/**
 * The onboarding flow's frame, inside the (flow) layout: a header with the way back, the step
 * indicator (or, when a screen was opened from elsewhere with `?return=`, the screen's name and a
 * close button back there), and the screen. It stays mounted between the onboarding screens, so
 * the identity check's photos are held here in memory while the user moves between them.
 */
export function OnboardingFrame({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(false);
  return (
    <LockContext.Provider value={setLocked}>
      <KycCaptureProvider>
        <Suspense fallback={<FallbackHeader />}>
          <OnboardingHeader locked={locked} />
        </Suspense>
        <main className="flow__main onb-main">
          <Suspense fallback={<Skeleton height={56} count={3} />}>
            <Screen>{children}</Screen>
          </Suspense>
        </main>
      </KycCaptureProvider>
    </LockContext.Provider>
  );
}

/** Keyed by the path, so every screen arrives along the brand angle (none under reduced motion). */
function Screen({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return <div key={pathname} className="onb-screen">{children}</div>;
}

function Brand() {
  return <span className="brand-link onb-brand"><Logo height={24} className="brand--wide" /><LogoSymbol size={32} className="brand--narrow" /></span>;
}

function FallbackHeader() {
  return <header className="flow__header"><div><Brand /></div><span /><span /></header>;
}

function OnboardingHeader({ locked }: { locked: boolean }) {
  const pathname = usePathname();
  const returnTo = useReturnPath();
  const back = locked ? null : backPathFor(pathname, returnTo);
  const index = stepIndexFor(pathname);
  return (
    <header className="flow__header onb-header">
      <div>
        {back
          ? <Link href={back} className="icon-btn" aria-label={t("common.back")}><Icon name="back" /></Link>
          : <Brand />}
      </div>
      {returnTo
        ? <p className="flow__title onb-header__title">{index >= 0 ? t(HEADER_TITLES[index]!) : t("onboarding.flow.title")}</p>
        : <Stepper current={index} steps={STEP_LABELS.map((key) => t(key))} />}
      {returnTo && !locked
        ? <Link href={returnTo} className="icon-btn" aria-label={t("common.close")}><Icon name="close" /></Link>
        : <span />}
    </header>
  );
}
