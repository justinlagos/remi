"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LogoSymbol } from "@/components/logo";
import { Button, ErrorState, Icon, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { AFTER_ONBOARDING, onboardingPath } from "./steps";
import { asError, useHeadingFocus } from "./use-onboarding";

/**
 * "Meet Remi": what Remi does, that it is an AI assistant, and that nothing is paid until the
 * user confirms with their PIN. Start marks the step done and opens Remi.
 */
export function MeetRemi() {
  const heading = useHeadingFocus();
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);

  async function start() {
    setStarting(true);
    setFailure(null);
    try {
      await api.completeOnboardingStep("MEET_REMI");
      router.push(AFTER_ONBOARDING);
    } catch (reason) {
      setFailure(asError(reason));
      setStarting(false);
    }
  }

  return (
    <div className="stack stack--lg">
      <div className="onb-intro onb-remi-intro">
        <span className="onb-remi-mark" aria-hidden="true"><LogoSymbol size={40} decorative /></span>
        <h1 className="title-screen" tabIndex={-1} ref={heading}>{t("onboarding.remi.title")}</h1>
        <p className="onb-lead">{t("onboarding.remi.lead")}</p>
      </div>
      <ul className="onb-points">
        <Point icon={<Icon name="send" />} title={t("onboarding.remi.askTitle")} body={t("onboarding.remi.askBody")} />
        <Point icon={<Icon name="receipt" />} title={t("onboarding.remi.slipTitle")} body={t("onboarding.remi.slipBody")} />
        <Point icon={<Icon name="lock" />} title={t("onboarding.remi.pinTitle")} body={t("onboarding.remi.pinBody")} />
        <Point icon={<Icon name="search" />} title={t("onboarding.remi.aiTitle")} body={t("onboarding.remi.aiBody")} />
      </ul>
      {failure && <ErrorState title={t("onboarding.remi.failed")} error={failure} />}
      <Button block loading={starting} onClick={() => void start()}>{t(starting ? "onboarding.remi.starting" : "onboarding.remi.start")}</Button>
    </div>
  );
}

function Point({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <li className="onb-point">
      <span className="onb-point__mark" aria-hidden="true">{icon}</span>
      <span className="onb-point__text">
        <span className="onb-point__title">{title}</span>
        <span>{body}</span>
      </span>
    </li>
  );
}

/** `/onboarding`: sends the user to the first unfinished step, or to Remi when every step is done. */
export function OnboardingStart() {
  const onboarding = useQuery(() => api.getOnboarding(), []);
  const router = useRouter();
  const target = onboarding.data ? onboardingPath(onboarding.data) : null;
  useEffect(() => { if (target) router.replace(target); }, [target, router]);
  return (
    <div className="stack stack--lg">
      <h1 className="sr-only">{t("onboarding.flow.title")}</h1>
      {onboarding.error && !onboarding.loading
        ? <ErrorState title={t("onboarding.start.failed")} error={onboarding.error} onRetry={onboarding.reload} />
        : <Skeleton height={64} count={3} label={t("onboarding.start.loading")} />}
    </div>
  );
}
