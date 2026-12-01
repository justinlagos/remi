"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, ErrorMark } from "@/components/ui";
import { t, type MessageKey } from "@/messages/en";
import { KycTitle } from "./kyc-intro";
import { useKycCapture } from "./kyc-capture";
import { PhotoCapture } from "./photo-capture";
import { DOCUMENT_TYPES, withReturn } from "./steps";
import { useHeadingFocus, useReturnPath } from "./use-onboarding";

type Errors = { type?: string; photo?: string };

/** Step one of the identity check: the kind of document, then a photo of it (back camera). */
export function KycDocument() {
  const capture = useKycCapture();
  const router = useRouter();
  const returnTo = useReturnPath();
  const heading = useHeadingFocus();
  const firstChoice = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<Errors>({});

  function next() {
    const found: Errors = {
      type: capture.documentType ? undefined : t("onboarding.document.typeRequired"),
      photo: capture.document ? undefined : t("onboarding.document.photoRequired"),
    };
    setErrors(found);
    if (found.type) { firstChoice.current?.focus(); return; }
    if (found.photo) { photoInput.current?.focus(); return; }
    router.push(withReturn("/onboarding/kyc/selfie", returnTo));
  }

  return (
    <div className="stack stack--lg">
      <div className="onb-intro">
        <KycTitle heading={heading}>{t("onboarding.document.title")}</KycTitle>
        <p className="onb-lead">{t("onboarding.document.lead")}</p>
      </div>
      <fieldset className="onb-choices" role="radiogroup" aria-labelledby="kyc-type-legend" aria-required="true"
        aria-invalid={errors.type ? true : undefined} aria-describedby={errors.type ? "kyc-type-error" : undefined}>
        <legend id="kyc-type-legend" className="onb-section-title">{t("onboarding.document.typeLegend")}</legend>
        {DOCUMENT_TYPES.map((type, index) => {
          const checked = capture.documentType === type;
          return (
            <label key={type} className="onb-choice" data-checked={checked || undefined}>
              <input ref={index === 0 ? firstChoice : undefined} type="radio" name="kyc-document-type" value={type} checked={checked}
                onChange={() => { capture.setDocumentType(type); setErrors((current) => ({ ...current, type: undefined })); }} />
              <span className="onb-choice__body">
                <span className="onb-choice__title">{t(`onboarding.document.type.${type}` as MessageKey)}</span>
                <span className="onb-choice__meta">{t(`onboarding.document.typeHelp.${type}` as MessageKey)}</span>
              </span>
            </label>
          );
        })}
        {errors.type && (
          <p id="kyc-type-error" className="field__error" role="alert">
            <ErrorMark /><span><span className="sr-only">{t("field.errorPrefix")} </span>{errors.type}</span>
          </p>
        )}
      </fieldset>
      <PhotoCapture id="kyc-document-photo" title={t("onboarding.document.photoTitle")} capture="environment" inputRef={photoInput}
        photo={capture.document} error={errors.photo} previewAlt={t("onboarding.document.preview")}
        takeLabel={t("onboarding.photo.take")} retakeLabel={t("onboarding.photo.retake")}
        onFile={(file) => { capture.setPhoto("document", file); setErrors((current) => ({ ...current, photo: undefined })); }} />
      <p className="onb-note">{t("onboarding.photo.memory")}</p>
      <Button block onClick={next}>{t("onboarding.document.continue")}</Button>
    </div>
  );
}
