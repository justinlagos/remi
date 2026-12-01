"use client";

import { useState, type ReactNode } from "react";
import { Notice } from "@/components/form";
import { SimulatedBadge } from "@/components/pay/simulated-badge";
import { Button, ButtonLink, ErrorState, Skeleton } from "@/components/ui";
import { api, type Kyc, type KycTier, type Money, type TierLimits } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";
import { withReturn } from "./steps";
import { asError, useFinishStep, useHeadingFocus, useReturnPath } from "./use-onboarding";

/** The title of a KYC screen, with the Simulated badge beside it. */
export function KycTitle({ heading, children }: { heading: (node: HTMLHeadingElement | null) => void; children: ReactNode }) {
  return (
    <div className="onb-title-row">
      <h1 className="title-screen" tabIndex={-1} ref={heading}>{children}</h1>
      <SimulatedBadge />
    </div>
  );
}

/** A tier's limits as rows, all figures from the backend. */
export function LimitRows({ limits, remaining }: { limits: TierLimits; remaining?: Money }) {
  return (
    <dl className="rows onb-limits">
      <LimitRow label={t("onboarding.kyc.perTransfer")} value={formatMoney(limits.perTransfer)} />
      <LimitRow label={t("onboarding.kyc.monthly")} value={formatMoney(limits.monthly)} />
      {remaining && <LimitRow label={t("onboarding.kyc.remaining")} value={formatMoney(remaining)} />}
    </dl>
  );
}

function LimitRow({ label, value }: { label: string; value: string }) {
  return <div className="row"><dt>{label}</dt><dd className="row__end"><span className="row__value">{value}</span></dd></div>;
}

function TierCard({ id, eyebrow, tier, limits, remaining, current }: {
  id: string; eyebrow: string; tier: KycTier; limits: TierLimits; remaining?: Money; current?: boolean;
}) {
  return (
    <section className="onb-tier" data-current={current || undefined} aria-labelledby={`${id}-name`}>
      <p className="onb-tier__eyebrow">{eyebrow}</p>
      <h2 id={`${id}-name`} className="onb-tier__name">{t(`onboarding.kyc.tier.${tier}` as MessageKey)}</h2>
      <p className="onb-tier__body">{t(`onboarding.kyc.tierBody.${tier}` as MessageKey)}</p>
      <LimitRows limits={limits} remaining={remaining} />
    </section>
  );
}

/**
 * What the tiers are and what they allow (from `GET /kyc`): the user's tier and limits now, and
 * the next tier's. "Verify my identity" starts the check; "Not now" marks the step done. Opened
 * with `?return=` (from a payment slip or the profile) it goes back there afterwards.
 */
export function KycIntro() {
  const kyc = useQuery(() => api.getKyc(), []);
  const heading = useHeadingFocus();
  return (
    <div className="stack stack--lg">
      <div className="onb-intro">
        <KycTitle heading={heading}>{t("onboarding.kyc.title")}</KycTitle>
        <p className="onb-lead">{t("onboarding.kyc.lead")}</p>
      </div>
      {kyc.data
        ? <KycTiers kyc={kyc.data} />
        : kyc.error
          ? <ErrorState title={t("onboarding.kyc.loadFailed")} error={kyc.error} onRetry={kyc.reload} />
          : <Skeleton height={180} count={2} label={t("onboarding.kyc.loading")} />}
    </div>
  );
}

function KycTiers({ kyc }: { kyc: Kyc }) {
  const returnTo = useReturnPath();
  const finish = useFinishStep();
  const [leaving, setLeaving] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const verified = kyc.next === null;
  const inReview = kyc.status === "IN_REVIEW";
  const rejected = kyc.status === "REJECTED";

  async function notNow() {
    setLeaving(true);
    setFailure(null);
    try {
      await finish(await api.completeOnboardingStep("KYC_INTRO"));
    } catch (reason) {
      setFailure(asError(reason));
      setLeaving(false);
    }
  }

  return (
    <>
      {verified && <Notice tone="positive" title={t("onboarding.kyc.verifiedTitle")}><p>{t("onboarding.kyc.verifiedBody")}</p></Notice>}
      {inReview && <Notice tone="neutral" title={t("onboarding.kyc.inReviewTitle")}><p>{t("onboarding.kyc.inReviewBody")}</p></Notice>}
      {rejected && !verified && (
        <Notice tone="negative" title={t("onboarding.kyc.rejectedTitle")}>{kyc.rejectionReason && <p>{kyc.rejectionReason}</p>}</Notice>
      )}
      <div className="onb-tiers">
        <TierCard id="kyc-now" eyebrow={t("onboarding.kyc.now")} tier={kyc.tier} limits={kyc.limits} remaining={kyc.usage.remainingThisMonth} current />
        {kyc.next && <TierCard id="kyc-next" eyebrow={t("onboarding.kyc.after")} tier={kyc.next.tier} limits={kyc.next.limits} />}
      </div>
      {!verified && !inReview && (
        <section className="onb-panel" aria-labelledby="kyc-need">
          <h2 id="kyc-need" className="onb-section-title">{t("onboarding.kyc.needTitle")}</h2>
          <ul className="onb-bullets">
            <li>{t("onboarding.kyc.need.document")}</li>
            <li>{t("onboarding.kyc.need.camera")}</li>
          </ul>
        </section>
      )}
      {failure && <ErrorState title={t("onboarding.kyc.notNowFailed")} error={failure} />}
      <div className="onb-actions">
        {verified ? (
          <Button block loading={leaving} onClick={() => void notNow()}>{t("common.continue")}</Button>
        ) : (
          <>
            {inReview
              ? <ButtonLink href={withReturn("/onboarding/kyc/result", returnTo)} block>{t("onboarding.kyc.seeCheck")}</ButtonLink>
              : <ButtonLink href={withReturn("/onboarding/kyc/document", returnTo)} block>{t(rejected ? "onboarding.kyc.tryAgain" : "onboarding.kyc.verify")}</ButtonLink>}
            <Button variant="neutral" block loading={leaving} onClick={() => void notNow()}>{t("onboarding.kyc.notNow")}</Button>
          </>
        )}
      </div>
    </>
  );
}
