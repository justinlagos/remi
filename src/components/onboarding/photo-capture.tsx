"use client";

import { useState, type Ref } from "react";
import { ErrorMark } from "@/components/ui";
import { t } from "@/messages/en";
import type { Photo } from "./kyc-capture";
import { photoProblem, PHOTO_MAX_MB, type PhotoProblem } from "./steps";

const PROBLEM_TEXT: Record<PhotoProblem, () => string> = {
  empty: () => t("onboarding.photo.empty"),
  notImage: () => t("onboarding.photo.notImage"),
  tooLarge: () => t("onboarding.photo.tooLarge", { size: PHOTO_MAX_MB }),
};

/**
 * Takes a photo with the camera (`capture`: the back camera for a document, the front one for a
 * selfie) or picks one from the device, then shows it with a way to retake it. The file input is
 * the control (visually hidden, still focusable); its label is drawn as the button. The photo is
 * handed up in memory only.
 */
export function PhotoCapture({ id, title, capture, photo, onFile, error, takeLabel, retakeLabel, previewAlt, inputRef }: {
  id: string; title: string; capture: "environment" | "user"; photo: Photo | null; onFile: (file: File) => void;
  /** A problem the screen found, such as no photo yet. */
  error?: string;
  takeLabel: string; retakeLabel: string; previewAlt: string; inputRef?: Ref<HTMLInputElement>;
}) {
  const [problem, setProblem] = useState<PhotoProblem | null>(null);
  const [status, setStatus] = useState("");
  const shown = problem ? PROBLEM_TEXT[problem]() : error;
  const errorId = `${id}-error`;
  return (
    <section className="onb-photo" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="onb-section-title">{title}</h2>
      <div className="onb-photo__frame" data-shape={capture === "user" ? "portrait" : "landscape"} data-empty={photo ? undefined : "true"}>
        {photo
          // eslint-disable-next-line @next/next/no-img-element -- a preview of a photo held in memory (a blob URL); nothing to optimise
          ? <img src={photo.url} alt={previewAlt} className="onb-photo__image" />
          : <CameraMark />}
      </div>
      <input ref={inputRef} id={id} type="file" accept="image/*" capture={capture} className="onb-photo__input sr-only"
        aria-invalid={shown ? true : undefined} aria-describedby={shown ? errorId : undefined}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared, so choosing the same photo again still counts as a change.
          event.target.value = "";
          if (!file) return;
          const found = photoProblem(file);
          setProblem(found);
          if (found) { setStatus(""); return; }
          onFile(file);
          setStatus(t("onboarding.photo.added"));
        }} />
      <label htmlFor={id} className={["btn", "btn--block", "onb-photo__button", photo ? "btn--neutral" : "btn--secondary"].join(" ")}>
        {photo ? retakeLabel : takeLabel}
      </label>
      {shown && (
        <p id={errorId} className="field__error" role="alert">
          <ErrorMark /><span><span className="sr-only">{t("field.errorPrefix")} </span>{shown}</span>
        </p>
      )}
      <p className="sr-only" role="status">{status}</p>
    </section>
  );
}

/** A camera outline in the empty frame. Decorative. */
function CameraMark() {
  return (
    <svg className="onb-photo__mark" width="40" height="40" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 8.5A1.5 1.5 0 015.5 7h2.25l1.5-2.25h5.5L16.25 7h2.25A1.5 1.5 0 0120 8.5v9a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 17.5zM12 16.25a3.25 3.25 0 100-6.5 3.25 3.25 0 000 6.5z"
        fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
