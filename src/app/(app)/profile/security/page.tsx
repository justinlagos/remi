"use client";

import { PageHeader } from "@/components/page";
import { Setting, StatusTag } from "@/components/profile/parts";
import { ButtonLink, ErrorState, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/** PIN and authenticator set-up happen in onboarding and come back here. */
const PIN_HREF = "/onboarding/pin?return=/profile/security";
const MFA_HREF = "/onboarding/mfa?return=/profile/security";

/**
 * The transaction PIN (set, not set or locked), the authenticator app (on or off) with its
 * recovery codes, and the amount above which a payment needs a code as well as the PIN, all
 * from `GET /security`.
 */
export default function SecurityPage() {
  const security = useQuery(() => api.getSecurity(), []);
  const data = security.data;
  return (
    <div className="stack stack--lg">
      <PageHeader back="/profile" title={t("profile.security.title")} lead={t("profile.security.lead")} />
      {security.error ? <ErrorState error={security.error} onRetry={security.reload} /> : !data ? <Skeleton height={160} count={2} label={t("profile.security.loading")} /> : (
        <div className="stack stack--lg enter">
          <Setting id="security-pin" icon="key" title={t("profile.security.pin")}
            status={data.pinLocked ? <StatusTag tone="failed">{t("profile.security.pinLocked")}</StatusTag>
              : <StatusTag tone={data.pinSet ? "done" : "attention"}>{t(data.pinSet ? "profile.security.pinSet" : "profile.security.pinNotSet")}</StatusTag>}
            body={t(data.pinLocked ? "profile.security.pinBodyLocked" : data.pinSet ? "profile.security.pinBodySet" : "profile.security.pinBodyNotSet")}
            action={!data.pinLocked && (
              <ButtonLink href={PIN_HREF} variant={data.pinSet ? "secondary" : "primary"} size="sm">
                {t(data.pinSet ? "profile.security.changePin" : "profile.security.setPin")}
              </ButtonLink>
            )} />
          <Setting id="security-mfa" icon="phone" title={t("profile.security.mfa")}
            status={<StatusTag tone={data.mfa.enabled ? "done" : "neutral"}>{t(data.mfa.enabled ? "profile.security.mfaOn" : "profile.security.mfaOff")}</StatusTag>}
            body={t(data.mfa.enabled ? "profile.security.mfaBodyOn" : "profile.security.mfaBodyOff")}
            action={!data.mfa.enabled && (
              <ButtonLink href={MFA_HREF} size="sm">
                <span aria-hidden="true">{t("profile.security.setUp")}</span><span className="sr-only">{t("profile.security.setUpLabel")}</span>
              </ButtonLink>
            )}>
            <dl className="rows">
              <div className="row">
                <dt>{t("profile.security.threshold")}</dt>
                <dd className="row__value">{formatMoney(data.mfaThreshold)}</dd>
              </div>
              {data.mfa.enabled && (
                <div className="row">
                  <dt>{t("profile.security.recovery")}</dt>
                  <dd className="row__value">{data.mfa.recoveryCodesRemaining}</dd>
                </div>
              )}
            </dl>
            <p className="profile-note">{t("profile.security.thresholdBody")}{data.mfa.enabled && <> {t("profile.security.recoveryBody")}</>}</p>
          </Setting>
        </div>
      )}
    </div>
  );
}
