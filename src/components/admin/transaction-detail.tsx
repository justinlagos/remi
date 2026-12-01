"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { EmptyState, PageHeader } from "@/components/page";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/primitives/dialog";
import { useToast } from "@/components/primitives/toast";
import { Button, ErrorState, Skeleton } from "@/components/ui";
import { adminApi } from "@/lib/api";
import type { AdminTransactionDetail, JournalLine, ProviderCall } from "@/lib/api/admin";
import type { TimelineStep } from "@/lib/api/types";
import { formatMoney, formatRate } from "@/lib/format";
import { t, type MessageKey } from "@/messages/en";
import { AdminIcon } from "./icons";
import { AmlBadge, Badge, OutcomeBadge, Section, TableRegion, TransferStatus, formatClock, formatDateTime, statusLabel } from "./parts";

const POLL_MS = 2000;
const toError = (reason: unknown) => (reason instanceof Error ? reason : new Error(t("error.generic")));

/** Still changing on its own: not finished, and not waiting for someone's decision. */
function isMoving(detail: AdminTransactionDetail): boolean {
  const { status, refund } = detail.transfer;
  if (status === "REFUNDED") return refund?.status !== "COMPLETED";
  return !["COMPLETED", "FAILED", "CANCELLED", "UNDER_REVIEW"].includes(status);
}

/**
 * One transfer for operations: its summary, AML screening with the manual decision, the
 * timeline, every provider call and the journal. While the transfer is moving the screen asks
 * again every 2 seconds, so an approval can be watched through to Completed.
 */
export function TransactionScreen() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<AdminTransactionDetail | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const run = useRef(0);

  const load = useCallback(() => {
    const current = ++run.current;
    adminApi.getAdminTransaction(id).then(
      (value) => { if (current === run.current) { setDetail(value); setError(null); } },
      (reason: unknown) => { if (current === run.current) setError(toError(reason)); },
    );
  }, [id]);

  /** An action's answer is the newest state: requests already in flight are ignored. */
  const apply = useCallback((value: AdminTransactionDetail) => {
    run.current += 1;
    setDetail(value);
    setError(null);
  }, []);

  useEffect(() => { load(); }, [load]);

  const shown = detail?.summary.id === id ? detail : null;
  const moving = shown ? isMoving(shown) : false;
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [moving, load]);

  return (
    <div className="stack stack--lg">
      <PageHeader back="/admin/transactions" title={t("admin.txd.title", { id })}
        lead={shown ? t("admin.txd.lead", { user: shown.summary.userName, recipient: shown.summary.recipientName }) : undefined} />
      {error && !shown ? <ErrorState error={error} onRetry={load} />
        : !shown ? <Skeleton height={320} count={2} />
        : <Detail detail={shown} moving={moving} onChange={apply} />}
    </div>
  );
}

function Detail({ detail, moving, onChange }: { detail: AdminTransactionDetail; moving: boolean; onChange: (detail: AdminTransactionDetail) => void }) {
  const { summary, transfer } = detail;
  const source = (amount: number) => formatMoney({ amount, currency: transfer.sourceAmount.currency });
  return (
    <div className="stack stack--lg">
      <div className="admin-grid admin-grid--detail">
        <Section id="txd-summary" title={t("admin.txd.summary")} lead={moving ? t("admin.txd.live") : undefined} className="card">
          <dl className="rows">
            <Fact label={t("admin.txd.status")}><TransferStatus status={summary.status} /></Fact>
            <Fact label={t("admin.txd.aml")}><AmlBadge status={summary.aml} /></Fact>
            <Fact label={t("admin.txd.channel")}>{t(`admin.channel.${summary.channel}`)}</Fact>
            <Fact label={t("admin.txd.user")}>{summary.userName} <code className="admin-cell-meta">{summary.userId}</code></Fact>
            <Fact label={t("admin.txd.recipient")}>{transfer.recipient.name}</Fact>
            <Fact label={t("admin.txd.destination")}>{t("admin.txd.destinationValue", { bank: transfer.recipient.bankName, ending: transfer.recipient.accountEnding })}</Fact>
            <Fact label={t("admin.txd.sent")}>{formatMoney(transfer.sourceAmount)}</Fact>
            <Fact label={t("admin.txd.fees")}>{source(transfer.fee.total)}</Fact>
            <Fact label={t("admin.txd.rate")}>{t("admin.txd.rateValue", { source: transfer.sourceAmount.currency, rate: formatRate(transfer.rate), target: transfer.targetAmount.currency })}</Fact>
            <Fact label={t("admin.txd.gets")}>{formatMoney(transfer.targetAmount)}</Fact>
            <Fact label={t("admin.txd.charge")}>{formatMoney(transfer.charge)}</Fact>
            <Fact label={t("admin.txd.method")}>{transfer.paymentMethod.label}</Fact>
            {transfer.reference && <Fact label={t("admin.txd.reference")}>{transfer.reference}</Fact>}
            {transfer.issue && (
              <Fact label={t("admin.txd.issue")}>
                <span className="admin-cell-stack admin-cell-stack--end"><code>{transfer.issue.code}</code><span className="admin-fact-text">{transfer.issue.message}</span></span>
              </Fact>
            )}
            {transfer.refund && (
              <Fact label={t("admin.txd.refund")}>
                {t("admin.txd.refundValue", { amount: formatMoney(transfer.refund.amount), destination: transfer.refund.destination, status: t(`admin.refund.${transfer.refund.status}`) })}
              </Fact>
            )}
            <Fact label={t("admin.txd.created")}>{formatDateTime(transfer.createdAt)}</Fact>
            <Fact label={t("admin.txd.updated")}>{formatDateTime(transfer.updatedAt)}</Fact>
          </dl>
        </Section>
        <div className="stack stack--lg">
          <AmlPanel detail={detail} onChange={onChange} />
          <Section id="txd-timeline" title={t("admin.timeline.title")} className="card">
            <Timeline steps={transfer.timeline} />
          </Section>
        </div>
      </div>
      <ProviderTrace detail={detail} onChange={onChange} />
      <Section id="txd-journal" title={t("admin.journal.title")} lead={t("admin.journal.caption")} className="card">
        {detail.journal.length === 0
          ? <EmptyState icon="receipt" title={t("admin.journal.empty")} body={t("admin.journal.emptyBody")} />
          : <Journal lines={detail.journal} />}
      </Section>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="row"><dt>{label}</dt><dd className="row__value">{children}</dd></div>;
}

/* ---- AML screening and the manual decision ---- */

function AmlPanel({ detail, onChange }: { detail: AdminTransactionDetail; onChange: (detail: AdminTransactionDetail) => void }) {
  const { aml, summary } = detail;
  const underReview = summary.status === "UNDER_REVIEW";
  return (
    <Section id="txd-aml" title={t("admin.aml.title")} className={underReview ? "card admin-card--attention" : "card"}>
      <dl className="rows">
        <Fact label={t("admin.aml.result")}><AmlBadge status={aml.status} /></Fact>
        <Fact label={t("admin.aml.score")}>{t("admin.aml.scoreValue", { score: aml.score })}</Fact>
      </dl>
      <div className="stack stack--sm">
        <h3 className="admin-subhead">{t("admin.aml.reasons")}</h3>
        {aml.reasons.length
          ? <ul className="admin-bullets">{aml.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          : <p>{t("admin.aml.noReasons")}</p>}
      </div>
      {underReview && (
        <div className="admin-decision">
          <div className="stack stack--sm">
            <h3 className="admin-subhead">{t("admin.aml.reviewTitle")}</h3>
            <p>{t("admin.aml.reviewBody")}</p>
          </div>
          <div className="cluster">
            <Decision kind="APPROVE" detail={detail} onChange={onChange} />
            <Decision kind="BLOCK" detail={detail} onChange={onChange} />
          </div>
        </div>
      )}
    </Section>
  );
}

/** Approve or Block, each behind a dialog whose focus starts on Cancel, the choice that changes nothing. */
function Decision({ kind, detail, onChange }: { kind: "APPROVE" | "BLOCK"; detail: AdminTransactionDetail; onChange: (detail: AdminTransactionDetail) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const { toast } = useToast();
  const approve = kind === "APPROVE";
  const { transfer } = detail;

  async function decide() {
    setBusy(true);
    setFailure(null);
    try {
      const result = await adminApi.decideReview(transfer.id, kind);
      setOpen(false);
      toast({ title: t(approve ? "admin.aml.approved" : "admin.aml.blocked"), tone: approve ? "positive" : "neutral" });
      onChange(result);
    } catch (reason) {
      setFailure(toError(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { setOpen(next); setFailure(null); } }}>
      <DialogTrigger asChild>
        <Button variant={approve ? "primary" : "negative-soft"}>{t(approve ? "admin.aml.approve" : "admin.aml.block")}</Button>
      </DialogTrigger>
      <DialogContent onOpenAutoFocus={(event) => { event.preventDefault(); cancel.current?.focus(); }}>
        <DialogHeader>
          <DialogTitle>{t(approve ? "admin.aml.approveTitle" : "admin.aml.blockTitle")}</DialogTitle>
          <DialogDescription>
            {approve
              ? t("admin.aml.approveBody", { recipient: transfer.recipient.name })
              : t("admin.aml.blockBody", { charge: formatMoney(transfer.charge), method: transfer.paymentMethod.label })}
          </DialogDescription>
        </DialogHeader>
        {failure && <ErrorState title={t("admin.aml.failed")} error={failure} />}
        <DialogFooter>
          <Button variant={approve ? "primary" : "negative"} block loading={busy} onClick={decide}>
            {t(approve ? "admin.aml.approveConfirm" : "admin.aml.blockConfirm")}
          </Button>
          <DialogClose asChild><Button ref={cancel} variant="neutral" block disabled={busy}>{t("admin.aml.cancel")}</Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---- timeline ---- */

const STEP_TONE: Record<TimelineStep["status"], "done" | "progress" | "neutral" | "failed"> = { DONE: "done", CURRENT: "progress", UPCOMING: "neutral", FAILED: "failed" };

function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <TableRegion label={t("admin.timeline.title")}>
      <table className="admin-table admin-table--compact">
        <caption className="sr-only">{t("admin.timeline.caption")}</caption>
        <thead>
          <tr><th scope="col">{t("admin.timeline.step")}</th><th scope="col">{t("admin.timeline.state")}</th><th scope="col">{t("admin.timeline.at")}</th></tr>
        </thead>
        <tbody>
          {steps.map((step) => (
            <tr key={step.state} aria-current={step.status === "CURRENT" ? "step" : undefined}>
              <th scope="row">{statusLabel(step.state)}</th>
              <td><Badge tone={STEP_TONE[step.status]}>{t(`admin.step.${step.status}` as MessageKey)}</Badge></td>
              <td className="admin-nowrap">{step.at ? formatClock(step.at) : <span className="text-secondary">{t("admin.timeline.notYet")}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableRegion>
  );
}

/* ---- provider calls and the webhook replay ---- */

function ProviderTrace({ detail, onChange }: { detail: AdminTransactionDetail; onChange: (detail: AdminTransactionDetail) => void }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);

  async function replay() {
    setBusy(true);
    setFailure(null);
    setDone(null);
    try {
      const result = await adminApi.replayWebhook(detail.transfer.id);
      onChange(result);
      setDone(t("admin.replay.done", { time: formatClock(new Date().toISOString()) }));
    } catch (reason) {
      setFailure(toError(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section id="txd-trace" title={t("admin.trace.title")} lead={t("admin.replay.help")} className="card"
      action={<Button variant="secondary" size="sm" loading={busy} onClick={replay}>{t("admin.replay.button")}</Button>}>
      <p className="admin-status-line" role="status">{done}</p>
      {failure && <ErrorState title={t("admin.replay.failed")} error={failure} />}
      {detail.providerTrace.length === 0
        ? <EmptyState icon="clock" title={t("admin.trace.empty")} body={t("admin.trace.emptyBody")} />
        : <TraceTable calls={detail.providerTrace} />}
    </Section>
  );
}

function TraceTable({ calls }: { calls: ProviderCall[] }) {
  return (
    <TableRegion label={t("admin.trace.title")}>
      <table className="admin-table">
        <caption className="sr-only">{t("admin.trace.caption")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("admin.trace.at")}</th>
            <th scope="col">{t("admin.trace.provider")}</th>
            <th scope="col">{t("admin.trace.operation")}</th>
            <th scope="col">{t("admin.trace.outcome")}</th>
            <th scope="col" className="admin-num">{t("admin.trace.latency")}</th>
            <th scope="col">{t("admin.trace.detail")}</th>
          </tr>
        </thead>
        <tbody>
          {calls.map((call, index) => (
            <tr key={`${call.at}-${call.operation}-${index}`}>
              <td className="admin-nowrap">{formatClock(call.at)}</td>
              <th scope="row" className="admin-cell-plain">{call.provider}</th>
              <td><code>{call.operation}</code></td>
              <td><OutcomeBadge outcome={call.outcome} /></td>
              <td className="admin-num">{t("admin.ms", { value: call.latencyMs })}</td>
              <td className="admin-cell-wide">{call.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableRegion>
  );
}

/* ---- the journal ---- */

const cents = (value: number) => Math.round(value * 100);

/**
 * Debit and credit columns, with a total per currency under them. The totals are added up here
 * from the lines the backend posted (in cents, so they do not drift), to show that they balance.
 */
function Journal({ lines }: { lines: JournalLine[] }) {
  const ordered = [...lines].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const totals = new Map<string, { debit: number; credit: number }>();
  for (const line of ordered) {
    const total = totals.get(line.currency) ?? { debit: 0, credit: 0 };
    total.debit += cents(line.debit);
    total.credit += cents(line.credit);
    totals.set(line.currency, total);
  }
  const amount = (value: number, currency: string) => (value ? formatMoney({ amount: value, currency }) : "");
  return (
    <TableRegion label={t("admin.journal.title")}>
      <table className="admin-table admin-table--journal">
        <caption className="sr-only">{t("admin.journal.caption")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("admin.journal.at")}</th>
            <th scope="col">{t("admin.journal.entry")}</th>
            <th scope="col">{t("admin.journal.account")}</th>
            <th scope="col">{t("admin.journal.memo")}</th>
            <th scope="col" className="admin-num">{t("admin.journal.debit")}</th>
            <th scope="col" className="admin-num">{t("admin.journal.credit")}</th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((line, index) => {
            const starts = index === 0 || ordered[index - 1]!.entryId !== line.entryId;
            return (
              <tr key={`${line.entryId}-${index}`} data-entry-start={starts || undefined}>
                <td className="admin-nowrap">{formatClock(line.at)}</td>
                <td><code>{line.entryId}</code></td>
                <th scope="row" className="admin-cell-plain">{line.account}</th>
                <td>{line.memo}</td>
                <td className="admin-num">{amount(line.debit, line.currency)}</td>
                <td className="admin-num">{amount(line.credit, line.currency)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          {[...totals].map(([currency, total]) => {
            const difference = total.debit - total.credit;
            return (
              <tr key={currency} data-balanced={difference === 0 ? "true" : "false"}>
                <th scope="row" colSpan={3}>{t("admin.journal.total", { currency })}</th>
                <td>
                  <span className="admin-balance">
                    <AdminIcon name={difference === 0 ? "check" : "cross"} size={18} />
                    {difference === 0 ? t("admin.journal.balanced") : t("admin.journal.unbalanced", { amount: formatMoney({ amount: Math.abs(difference) / 100, currency }) })}
                  </span>
                </td>
                <td className="admin-num">{formatMoney({ amount: total.debit / 100, currency })}</td>
                <td className="admin-num">{formatMoney({ amount: total.credit / 100, currency })}</td>
              </tr>
            );
          })}
        </tfoot>
      </table>
    </TableRegion>
  );
}
