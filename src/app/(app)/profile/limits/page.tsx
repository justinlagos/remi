"use client";

import { Notice } from "@/components/form";
import { PageHeader } from "@/components/page";
import { StatusTag, type Tone } from "@/components/profile/parts";
import { ButtonLink, ErrorState, Skeleton } from "@/components/ui";
import { api, type KycStatus } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";

const STATUS_TONE: Record<KycStatus, Tone> = { NOT_STARTED: "neutral", IN_REVIEW: "attention", APPROVED: "done", REJECTED: "failed" };
/** The identity check starts in onboarding and comes back here when it is done. */
const UPGRADE_HREF = "/onboarding/kyc?return=/profile/limits";

/**
 * The user's KYC tier, its status, the limits and this month's use, exactly as `GET /kyc`
 * returns them. The screen never adds up, compares or works out a figure.
 */
export default function LimitsPage() {
  const kyc = useQuery(() => api.getKyc(), []);
  const data = kyc.data;
  const tierName = (tier: string) => t(`profile.limits.tier.${tier}` as MessageKey);
  return (
    <div className="stack stack--lg">
      <PageHeader back="/profile" title={t("profile.limits.title")} lead={t("profile.limits.lead")} />
      {kyc.error ? <ErrorState error={kyc.error} onRetry={kyc.reload} /> : !data ? <Skeleton height={320} label={t("profile.limits.loading")} /> : (
        <div className="stack stack--lg enter">
          <section className="card section" aria-labelledby="limits-tier">
            <div className="profile-tier">
              <h2 id="limits-tier">{t("profile.limits.tierTitle", { tier: tierName(data.tier) })}</h2>
              <StatusTag tone={STATUS_TONE[data.status]}>{t(`profile.limits.status.${data.status}` as MessageKey)}</StatusTag>
            </div>
            {data.status === "REJECTED" && (
              <Notice tone="negative" title={t("profile.limits.rejectedTitle")}>
                {data.rejectionReason && <p>{data.rejectionReason}</p>}
              </Notice>
            )}
            {data.status === "IN_REVIEW" && (
              <Notice tone="caution" title={t("profile.limits.reviewTitle")}><p>{t("profile.limits.reviewBody")}</p></Notice>
            )}
            <dl className="rows" aria-label={t("profile.limits.yours")}>
              <div className="row"><dt>{t("profile.limits.perTransfer")}</dt><dd className="row__value">{formatMoney(data.limits.perTransfer)}</dd></div>
              <div className="row"><dt>{t("profile.limits.monthly")}</dt><dd className="row__value">{formatMoney(data.limits.monthly)}</dd></div>
              <div className="row"><dt>{t("profile.limits.used")}</dt><dd className="row__value">{formatMoney(data.usage.thisMonth)}</dd></div>
              <div className="row"><dt>{t("profile.limits.remaining")}</dt><dd className="row__value">{formatMoney(data.usage.remainingThisMonth)}</dd></div>
            </dl>
          </section>
          {data.next ? (
            data.status !== "IN_REVIEW" && (
              <section className="card section" aria-labelledby="limits-next">
                <h2 id="limits-next">{t("profile.limits.nextTitle", { tier: tierName(data.next.tier) })}</h2>
                <p>{t("profile.limits.nextBody", { perTransfer: formatMoney(data.next.limits.perTransfer), monthly: formatMoney(data.next.limits.monthly) })}</p>
                <div>
                  <ButtonLink href={UPGRADE_HREF}>{t(data.status === "REJECTED" ? "profile.limits.tryAgain" : "profile.limits.upgrade")}</ButtonLink>
                </div>
              </section>
            )
          ) : <p className="profile-note">{t("profile.limits.top")}</p>}
        </div>
      )}
    </div>
  );
}
