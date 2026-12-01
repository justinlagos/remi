"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { KycDocumentType } from "@/lib/api";

export type Photo = { file: File; url: string };
type PhotoKind = "document" | "selfie";

type Capture = {
  documentType: KycDocumentType | null;
  document: Photo | null;
  selfie: Photo | null;
};

type CaptureApi = Capture & {
  setDocumentType: (type: KycDocumentType) => void;
  /** A new photo replaces the last one; null removes it. */
  setPhoto: (kind: PhotoKind, file: File | null) => void;
  /** Drops both photos, after they are sent. */
  clear: () => void;
};

const EMPTY: Capture = { documentType: null, document: null, selfie: null };
const KycCaptureContext = createContext<CaptureApi | null>(null);

/**
 * The identity check's photos, held in memory for the onboarding screens only: never written to
 * sessionStorage, localStorage or any other storage. A reload or leaving onboarding drops them.
 * Each photo has an object URL for its preview, revoked as soon as the photo is replaced, sent
 * or left behind.
 */
export function KycCaptureProvider({ children }: { children: ReactNode }) {
  const [capture, setCapture] = useState<Capture>(EMPTY);
  const urls = useRef<Record<PhotoKind, string | null>>({ document: null, selfie: null });

  useEffect(() => {
    const held = urls.current;
    return () => { for (const url of Object.values(held)) if (url) URL.revokeObjectURL(url); };
  }, []);

  const setPhoto = useCallback((kind: PhotoKind, file: File | null) => {
    const previous = urls.current[kind];
    if (previous) URL.revokeObjectURL(previous);
    const url = file ? URL.createObjectURL(file) : null;
    urls.current[kind] = url;
    setCapture((current) => ({ ...current, [kind]: file && url ? { file, url } : null }));
  }, []);

  const clear = useCallback(() => {
    for (const kind of ["document", "selfie"] as const) {
      const url = urls.current[kind];
      if (url) URL.revokeObjectURL(url);
      urls.current[kind] = null;
    }
    setCapture(EMPTY);
  }, []);

  const value = useMemo<CaptureApi>(() => ({
    ...capture,
    setDocumentType: (documentType) => setCapture((current) => ({ ...current, documentType })),
    setPhoto,
    clear,
  }), [capture, setPhoto, clear]);

  return <KycCaptureContext.Provider value={value}>{children}</KycCaptureContext.Provider>;
}

export function useKycCapture(): CaptureApi {
  const value = useContext(KycCaptureContext);
  if (!value) throw new Error("useKycCapture must be used inside the onboarding layout");
  return value;
}
