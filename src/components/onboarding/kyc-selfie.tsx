"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ButtonLink, Button, ErrorState, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { t, type MessageKey } from "@/messages/en";
import { KycTitle } from "./kyc-intro";
import { useKycCapture } from "./kyc-capture";
import { PhotoCapture } from "./photo-capture";
import { withReturn } from "./steps";
import { asError, useHeadingFocus, useReturnPath } from "./use-onboarding";

/**
 * Step two of the identity check: a selfie (front camera), then both photos go to
 * `api.submitKyc`. They are dropped from memory as soon as they are sent.
 */
export function KycSelfie() {
  const capture = useKycCapture();
  const router = useRouter();
  const returnTo = useReturnPath();
  const heading = useHeadingFocus();
  const photoInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<Error | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const documentHref = withReturn("/onboarding/kyc/document", returnTo);

  if (sent) return <Skeleton height={64} count={3} label={t("onboarding.selfie.submitting")} />;

  // Photos live in memory only, so after a reload the document photo has to be added again.
  if (!capture.document || !capture.documentType) {
    return (
      <div className="stack stack--lg">
        <div className="onb-intro">
          <KycTitle heading={heading}>{t("onboarding.selfie.noDocumentTitle")}</KycTitle>
          <p className="onb-lead">{t("onboarding.selfie.noDocumentBody")}</p>
        </div>
        <ButtonLink href={documentHref} block>{t("onboarding.selfie.noDocumentAction")}</ButtonLink>
      </div>
    );
  }

  const { documentType, document } = capture;
  async function submit() {
    if (submitting) return;
    if (!capture.selfie) { setError(t("onboarding.selfie.photoRequired")); photoInput.current?.focus(); return; }
    setSubmitting(true);
    setFailure(null);
    try {
      await api.submitKyc({ documentType, document: document.file, selfie: capture.selfie.file });
    } catch (reason) {
      setFailure(asError(reason));
      setSubmitting(false);
      return;
    }
    // Having sent the photos, the introduction step is done too. Not worth stopping for if it fails.
    await api.completeOnboardingStep("KYC_INTRO").catch(() => undefined);
    setSent(true);
    capture.clear();
    router.push(withReturn("/onboarding/kyc/result", returnTo));
  }

  return (
    <div className="stack stack--lg">
      <div className="onb-intro">
        <KycTitle heading={heading}>{t("onboarding.selfie.title")}</KycTitle>
        <p className="onb-lead">{t("onboarding.selfie.lead")}</p>
      </div>
      <div className="onb-summary">
        {/* eslint-disable-next-line @next/next/no-img-element -- a preview of a photo held in memory (a blob URL); nothing to optimise */}
        <img src={document.url} alt="" className="onb-summary__thumb" />
        <p className="onb-summary__text">{t("onboarding.selfie.document", { type: t(`onboarding.document.type.${documentType}` as MessageKey) })}</p>
        <Link href={documentHref} className="link-action onb-summary__link" aria-label={t("onboarding.selfie.changeDocumentLabel")}>{t("onboarding.selfie.changeDocument")}</Link>
      </div>
      <PhotoCapture id="kyc-selfie-photo" title={t("onboarding.selfie.photoTitle")} capture="user" inputRef={photoInput}
        photo={capture.selfie} error={error} previewAlt={t("onboarding.selfie.preview")}
        takeLabel={t("onboarding.selfie.take")} retakeLabel={t("onboarding.selfie.retake")}
        onFile={(file) => { capture.setPhoto("selfie", file); setError(undefined); }} />
      <p className="onb-note">{t("onboarding.photo.memory")}</p>
      {failure && <ErrorState title={t("onboarding.selfie.failed")} error={failure} />}
      <Button block loading={submitting} onClick={() => void submit()}>{t(submitting ? "onboarding.selfie.submitting" : "onboarding.selfie.submit")}</Button>
    </div>
  );
}
