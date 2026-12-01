"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/components/form";
import { Button, ButtonLink, ErrorState, Skeleton, SuccessMark } from "@/components/ui";
import { api, type Kyc } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { KycTitle, LimitRows } from "./kyc-intro";
import { withReturn } from "./steps";
import { asError, useFinishStep, useHeadingFocus, useReturnPath } from "./use-onboarding";

/** How often a check in review is asked about again. */
const POLL_MS = 2000;
/** How long the calm "checking" state lasts before it says the check is still in review. */
export const REVIEW_WINDOW_MS = 20_000;

type View = "loading" | "error" | "checking" | "review" | "approved" | "rejected" | "none";

function viewOf(kyc: Kyc | undefined, failed: boolean, waited: boolean): View {
  if (!kyc) return failed ? "error" : "loading";
  switch (kyc.status) {
    case "IN_REVIEW": return waited ? "review" : "checking";
    case "APPROVED": return "approved";
    case "REJECTED": return "rejected";
    default: return "none";
  }
}

/**
 * The identity check's outcome. While the backend says IN_REVIEW it asks again every 2 seconds and
 * shows a calm progress state; after a while it says the check is still in review and what happens
 * next. Then APPROVED with the new limits, or REJECTED with the reason and a way to try again.
 * Blocked actions elsewhere (a limit on a payment slip, a notification) link here.
 */
export function KycResult() {
  const kyc = useQuery(() => api.getKyc(), []);
  const [attempt, setAttempt] = useState(0);
  const [waited, setWaited] = useState(false);
  const reviewing = kyc.data?.status === "IN_REVIEW";

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), REVIEW_WINDOW_MS);
    return () => clearTimeout(timer);
  }, [attempt]);

  // Ask again while the check is in review; a failed poll keeps the last answer and tries again.
  const { loading, reload } = kyc;
  useEffect(() => {
    if (!reviewing || waited || loading) return;
    const timer = setTimeout(reload, POLL_MS);
    return () => clearTimeout(timer);
  }, [reviewing, waited, loading, reload]);

  const view = viewOf(kyc.data, kyc.error !== null, waited);
  return (
    <ResultView key={view} view={view} kyc={kyc.data} error={kyc.error} onRetry={kyc.reload}
      onCheckAgain={() => { setWaited(false); setAttempt((value) => value + 1); kyc.reload(); }} />
  );
}

function ResultView({ view, kyc, error, onRetry, onCheckAgain }: {
  view: View; kyc: Kyc | undefined; error: Error | null; onRetry: () => void; onCheckAgain: () => void;
}) {
  const heading = useHeadingFocus();
  const returnTo = useReturnPath();
  const finish = useFinishStep();
  const [leaving, setLeaving] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);

  async function next() {
    setLeaving(true);
    setFailure(null);
    try { await finish(); } catch (reason) { setFailure(asError(reason)); setLeaving(false); }
  }

  const proceed = (variant: "primary" | "neutral" = "primary") => (
    <Button variant={variant} block loading={leaving} onClick={() => void next()}>{t("onboarding.result.continue")}</Button>
  );
  const footer = failure && <ErrorState title={t("onboarding.next.failed")} error={failure} />;

  if (view === "loading" || view === "error" || !kyc) {
    return (
      <div className="stack stack--lg">
        <KycTitle heading={heading}>{t("onboarding.result.metaTitle")}</KycTitle>
        {view === "error" && error
          ? <ErrorState title={t("onboarding.result.loadFailed")} error={error} onRetry={onRetry} />
          : <Skeleton height={64} count={3} label={t("onboarding.result.loading")} />}
      </div>
    );
  }

  if (view === "checking") {
    return (
      <div className="stack stack--lg" data-kyc-view={view}>
        <div className="onb-checking">
          <span className="onb-checking__mark" aria-hidden="true"><span /></span>
          <KycTitle heading={heading}>{t("onboarding.result.checkingTitle")}</KycTitle>
          <p className="onb-lead">{t("onboarding.result.checkingBody")}</p>
        </div>
        {footer}
        {proceed("neutral")}
      </div>
    );
  }

  if (view === "review") {
    return (
      <div className="stack stack--lg" data-kyc-view={view}>
        <div className="onb-intro">
          <KycTitle heading={heading}>{t("onboarding.result.reviewTitle")}</KycTitle>
          <p className="onb-lead">{t("onboarding.result.reviewBody")}</p>
        </div>
        <section className="onb-panel" aria-labelledby="kyc-next-title">
          <h2 id="kyc-next-title" className="onb-section-title">{t("onboarding.result.nextTitle")}</h2>
          <ul className="onb-bullets">
            <li>{t("onboarding.result.nextNotify")}</li>
            <li>{t("onboarding.result.nextLimits", { perTransfer: formatMoney(kyc.limits.perTransfer), monthly: formatMoney(kyc.limits.monthly) })}</li>
          </ul>
        </section>
        {footer}
        <div className="onb-actions">
          {proceed()}
          <Button variant="neutral" block onClick={onCheckAgain}>{t("onboarding.result.checkAgain")}</Button>
        </div>
      </div>
    );
  }

  if (view === "approved") {
    return (
      <div className="stack stack--lg" data-kyc-view={view}>
        <div className="onb-done">
          <SuccessMark />
          <KycTitle heading={heading}>{t("onboarding.result.approvedTitle")}</KycTitle>
          <p className="onb-lead">{t("onboarding.result.approvedBody")}</p>
        </div>
        <div className="onb-panel"><LimitRows limits={kyc.limits} /></div>
        {footer}
        {proceed()}
      </div>
    );
  }

  if (view === "rejected") {
    return (
      <div className="stack stack--lg" data-kyc-view={view}>
        <div className="onb-intro">
          <KycTitle heading={heading}>{t("onboarding.result.rejectedTitle")}</KycTitle>
          <p className="onb-lead">{t("onboarding.result.rejectedBody")}</p>
        </div>
        {kyc.rejectionReason && <Notice tone="negative" title={t("onboarding.result.reasonTitle")}><p>{kyc.rejectionReason}</p></Notice>}
        {footer}
        <div className="onb-actions">
          <ButtonLink href={withReturn("/onboarding/kyc/document", returnTo)} block>{t("onboarding.result.tryAgain")}</ButtonLink>
          {proceed("neutral")}
        </div>
      </div>
    );
  }

  return (
    <div className="stack stack--lg" data-kyc-view={view}>
      <div className="onb-intro">
        <KycTitle heading={heading}>{t("onboarding.result.noneTitle")}</KycTitle>
        <p className="onb-lead">{t("onboarding.result.noneBody")}</p>
      </div>
      {footer}
      <div className="onb-actions">
        <ButtonLink href={withReturn("/onboarding/kyc", returnTo)} block>{t("onboarding.kyc.verify")}</ButtonLink>
        {proceed("neutral")}
      </div>
    </div>
  );
}
