"use client";

import { useEffect, useEffectEvent, useId, useState } from "react";
import { Notice, type NoticeTone } from "@/components/form";
import { ErrorState, Skeleton, StatusBadge } from "@/components/ui";
import { api, type TimelineStep, type TransferDetail } from "@/lib/api";
import { formatMoney, formatTime } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";

export type TransferTimelineProps = {
  /** Shown at once. With `id` as well, it is the first state and live updates follow. */
  transfer?: TransferDetail;
  /** Subscribes through `api.subscribeTransfer` and follows every change. */
  id?: string;
  /** Called with each new state, for example to move on once it is COMPLETED. */
  onChange?: (transfer: TransferDetail) => void;
  headingLevel?: 2 | 3;
};

/**
 * Where a transfer is: its status, the five steps to Completed with the time each was reached,
 * what went wrong and what to do next, the refund, and the bank details to pay to while a bank
 * transfer is awaited. An ordered list; a change of status is announced politely.
 */
export function TransferTimeline({ transfer: given, id, onChange, headingLevel = 2 }: TransferTimelineProps) {
  const [live, setLive] = useState<TransferDetail | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const initial = useQuery(() => (id && !given ? api.getTransfer(id) : Promise.resolve(null)), [id ?? null, Boolean(given)]);
  const changed = useEffectEvent((next: TransferDetail, previous: string | null) => {
    if (previous && previous !== next.status) setAnnouncement(t("pay.timeline.now", { status: t(`status.${next.status}`) }));
    onChange?.(next);
  });

  useEffect(() => {
    if (!id) return;
    let previous: string | null = null;
    const stop = api.subscribeTransfer(id, (next) => {
      setLive(next);
      changed(next, previous);
      previous = next.status;
    });
    return stop;
  }, [id]);

  // Whichever state is newest: the live one, or one the screen passed in after its own change (a cancel).
  const transfer = [live && (!id || live.id === id) ? live : null, given ?? null, initial.data ?? null]
    .filter((item): item is TransferDetail => item !== null)
    .reduce<TransferDetail | null>((best, item) => (!best || Date.parse(item.updatedAt) > Date.parse(best.updatedAt) ? item : best), null);
  if (!transfer) {
    if (initial.error) return <ErrorState error={initial.error} onRetry={initial.reload} />;
    return <Skeleton height={334} label={t("pay.timeline.loading")} />;
  }
  return <TimelineView transfer={transfer} announcement={announcement} headingLevel={headingLevel} />;
}

const ISSUE_TONE: Partial<Record<TransferDetail["status"], NoticeTone>> = { FAILED: "negative", REFUNDED: "caution", UNDER_REVIEW: "neutral" };

/**
 * What changed since the timeline was last drawn: the steps whose state moved, and whether the
 * transfer's status did. Only those animate, so a step reached while the person watches settles
 * in with its tick, while the first load is simply drawn. Derived during render (React's pattern
 * for state that follows a prop), so the change is known in the same frame it is drawn.
 */
function useChanges(transfer: TransferDetail) {
  const steps = Object.fromEntries(transfer.timeline.map((step) => [step.state, step.status])) as Record<string, string>;
  const key = `${transfer.status}|${transfer.timeline.map((step) => step.status).join(",")}`;
  const [seen, setSeen] = useState({ key, steps, status: transfer.status, just: {} as Record<string, string>, statusChanged: false });
  if (seen.key !== key) {
    const just = Object.fromEntries(Object.entries(steps).filter(([state, status]) => seen.steps[state] !== status));
    setSeen({ key, steps, status: transfer.status, just, statusChanged: seen.status !== transfer.status });
  }
  return seen;
}

function TimelineView({ transfer, announcement, headingLevel }: { transfer: TransferDetail; announcement: string; headingLevel: 2 | 3 }) {
  const titleId = useId();
  const changes = useChanges(transfer);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const issueTitle = (["FAILED", "REFUNDED", "UNDER_REVIEW"] as const).find((status) => status === transfer.status);
  return (
    <section className="pay-timeline" aria-labelledby={titleId} data-status={transfer.status} data-just-status={changes.statusChanged || undefined}>
      <div className="pay-timeline__head">
        <Heading id={titleId} className="pay-timeline__title">{t("pay.timeline.title")}</Heading>
        <span key={transfer.status} className="pay-timeline__badge"><StatusBadge status={transfer.status} /></span>
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
      {transfer.estimatedArrival && <p className="pay-timeline__arrival">{t("pay.timeline.arrival", { estimate: transfer.estimatedArrival })}</p>}

      {transfer.bankTransfer && (
        <div className="pay-bank" aria-labelledby={`${titleId}-bank`}>
          <h3 id={`${titleId}-bank`} className="pay-bank__title">{t("pay.timeline.bankTitle")}</h3>
          <p>{t("pay.timeline.bankBody")}</p>
          <dl className="rows">
            <BankRow label={t("pay.timeline.bank.payee")} value={transfer.bankTransfer.payee} />
            <BankRow label={t("pay.timeline.bank.sortCode")} value={transfer.bankTransfer.sortCode} />
            <BankRow label={t("pay.timeline.bank.accountNumber")} value={transfer.bankTransfer.accountNumber} />
            <BankRow label={t("pay.timeline.bank.reference")} value={transfer.bankTransfer.reference} />
            <BankRow label={t("pay.timeline.bank.amount")} value={formatMoney(transfer.bankTransfer.amount)} />
          </dl>
        </div>
      )}

      <ol className="pay-timeline__steps">
        {transfer.timeline.map((step) => (
          <li key={step.state} className="pay-step" data-status={step.status} data-just={changes.just[step.state]} aria-current={step.status === "CURRENT" ? "step" : undefined}>
            <StepMark key={step.status} status={step.status} />
            <span className="pay-step__label">
              {t(`status.${step.state}`)}
              <span className="sr-only">, {t(`pay.timeline.step.${step.status}` as MessageKey)}</span>
            </span>
            {step.at && <time className="pay-step__time" dateTime={step.at}>{formatTime(step.at)}</time>}
          </li>
        ))}
      </ol>

      {transfer.issue && (
        <Notice tone={ISSUE_TONE[transfer.status] ?? "neutral"} title={t(issueTitle ? `pay.timeline.issue.${issueTitle}` : "pay.timeline.issue.other")}>
          <p>{transfer.issue.message}</p>
          {transfer.issue.nextStep && <p className="bold text-primary">{transfer.issue.nextStep}</p>}
        </Notice>
      )}
      {transfer.refund && (
        <p className="pay-timeline__refund" data-refund={transfer.refund.status}>
          {t(`pay.timeline.refund.${transfer.refund.status}`, { amount: formatMoney(transfer.refund.amount), destination: transfer.refund.destination })}
        </p>
      )}
    </section>
  );
}

function BankRow({ label, value }: { label: string; value: string }) {
  return <div className="row"><dt>{label}</dt><dd className="row__value">{value}</dd></div>;
}

/** Each state has its own shape as well as its own colour: a tick, a dot in a ring, an empty ring, a cross. */
function StepMark({ status }: { status: TimelineStep["status"] }) {
  return (
    <span className="pay-step__mark" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24">
        {status === "DONE" && <><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="var(--color-content-on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>}
        {status === "CURRENT" && <><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" /><circle className="pay-step__pulse" cx="12" cy="12" r="4.5" fill="currentColor" /></>}
        {status === "UPCOMING" && <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />}
        {status === "FAILED" && <><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" fill="none" stroke="var(--color-content-on-accent)" strokeWidth="2" strokeLinecap="round" /></>}
      </svg>
    </span>
  );
}
