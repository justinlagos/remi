"use client";

import { useCallback, useRef, useState } from "react";
import { CheckboxField, Notice } from "@/components/form";
import { Button, ErrorState, Skeleton } from "@/components/ui";
import { api, type NameCheck, type RecipientRequest } from "@/lib/api";
import { t } from "@/messages/en";

export type CheckState = { phase: "loading" } | { phase: "error"; error: Error } | { phase: "result"; result: NameCheck };

/**
 * Runs `POST /recipients/check` (decision 10) and keeps the latest answer; an answer to an older
 * run is dropped. Starting again resets the "continue anyway" tick.
 */
export function useNameCheck() {
  const [check, setCheck] = useState<CheckState>({ phase: "loading" });
  const [acknowledged, setAcknowledged] = useState(false);
  const run = useRef(0);
  const start = useCallback(async (request: RecipientRequest) => {
    const current = ++run.current;
    setCheck({ phase: "loading" });
    setAcknowledged(false);
    try {
      const result = await api.checkRecipientName(request);
      if (current === run.current) setCheck({ phase: "result", result });
    } catch (reason) {
      if (current === run.current) setCheck({ phase: "error", error: reason instanceof Error ? reason : new Error(t("error.generic")) });
    }
  }, []);
  return { check, acknowledged, setAcknowledged, start };
}

/**
 * The outcome of the name check, with the choices each outcome allows: a match saves; a close
 * match offers the suggested name or going back; no match needs a ticked confirmation before
 * "Continue anyway"; unavailable offers a retry or saving without the check. Used by adding and
 * by editing a recipient.
 */
export function NameCheckOutcome({ name, check, saving, acknowledged, onAcknowledged, onEdit, onRetry, onSave, saveLabel = t("addRecipient.check.save") }: {
  name: string; check: CheckState; saving: boolean; acknowledged: boolean; onAcknowledged: (value: boolean) => void;
  onEdit: () => void; onRetry: () => void; onSave: (name: string) => void; saveLabel?: string;
}) {
  const result = check.phase === "result" ? check.result : null;
  const suggested = result?.status === "CLOSE_MATCH" ? result.suggestedName : undefined;
  // A close match without a suggested name gives the user nothing to accept, so it is handled as no match.
  const outcome = result?.status === "CLOSE_MATCH" && !suggested ? "NO_MATCH" : result?.status;
  return (
    <div className="stack" aria-live="polite" data-testid="name-check">
      {check.phase === "loading" && <><p>{t("addRecipient.check.checking")}</p><Skeleton height={96} /></>}
      {check.phase === "error" && <ErrorState title={t("addRecipient.check.failed")} error={check.error} onRetry={onRetry} />}
      {outcome === "MATCH" && (
        <>
          <Notice tone="positive" title={t("addRecipient.check.MATCH.title")}>
            <p>{t("addRecipient.check.MATCH.body", { name })}</p>
          </Notice>
          <Button block loading={saving} onClick={() => onSave(name)}>{saveLabel}</Button>
        </>
      )}
      {outcome === "CLOSE_MATCH" && suggested && (
        <>
          <Notice tone="caution" title={t("addRecipient.check.CLOSE_MATCH.title")}>
            <p>{t("addRecipient.check.CLOSE_MATCH.body", { name, suggested })}</p>
          </Notice>
          <Button block loading={saving} onClick={() => onSave(suggested)}>{t("addRecipient.check.CLOSE_MATCH.use", { suggested })}</Button>
          <Button block variant="neutral" disabled={saving} onClick={onEdit}>{t("addRecipient.check.edit")}</Button>
        </>
      )}
      {outcome === "NO_MATCH" && (
        <>
          <Notice tone="negative" title={t("addRecipient.check.NO_MATCH.title")}>
            <p>{t("addRecipient.check.NO_MATCH.body", { name })}</p>
            <p className="bold text-primary">{t("addRecipient.check.NO_MATCH.warning")}</p>
          </Notice>
          <Button block disabled={saving} onClick={onEdit}>{t("addRecipient.check.edit")}</Button>
          <CheckboxField id="rcp-acknowledge" label={t("addRecipient.check.NO_MATCH.confirm")} checked={acknowledged} onChecked={onAcknowledged} />
          <Button block variant="negative" disabled={!acknowledged} loading={saving} onClick={() => onSave(name)}>{t("addRecipient.check.NO_MATCH.continue")}</Button>
        </>
      )}
      {outcome === "UNAVAILABLE" && (
        <>
          <Notice tone="neutral" title={t("addRecipient.check.UNAVAILABLE.title")}>
            <p>{t("addRecipient.check.UNAVAILABLE.body")}</p>
          </Notice>
          <Button block disabled={saving} onClick={onRetry}>{t("addRecipient.check.UNAVAILABLE.retry")}</Button>
          <Button block variant="neutral" loading={saving} onClick={() => onSave(name)}>{t("addRecipient.check.UNAVAILABLE.save")}</Button>
        </>
      )}
    </div>
  );
}
