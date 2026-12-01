"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/page";
import { ErrorState, Skeleton } from "@/components/ui";
import { adminApi } from "@/lib/api";
import type { AdminTransaction, AgentTrace } from "@/lib/api/admin";
import type { AgentCard, AgentMessage } from "@/lib/api/types";
import { formatMoney, formatNumber } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { AdminIcon } from "./icons";
import { Section, formatClock, prettyJson, statusLabel } from "./parts";

type Check = NonNullable<AgentTrace["confirmationCheck"]>;

/**
 * One conversation with Remi: the transcript, with each card shown as a short summary (its type,
 * the ids it names, and for transfers the figures the platform holds), and beside each of Remi's
 * turns its trace: model, timings, tokens, cost, tool calls and the confirmation check.
 */
export function ConversationScreen() {
  const { id } = useParams<{ id: string }>();
  const conversation = useQuery(() => adminApi.getConversation(id), [id]);
  // The platform's own record of the transfers the cards name. Without it the cards show their ids only.
  const transfers = useQuery(() => adminApi.getAdminTransactions(), []);
  const data = conversation.data?.thread.id === id ? conversation.data : undefined;

  if (conversation.error && !data) {
    return (
      <div className="stack stack--lg">
        <PageHeader back="/admin/conversations" title={t("admin.meta.conversation")} />
        <ErrorState error={conversation.error} onRetry={conversation.reload} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="stack stack--lg">
        <PageHeader back="/admin/conversations" title={t("admin.meta.conversation")} />
        <Skeleton height={160} count={3} />
      </div>
    );
  }

  const traces = new Map(data.traces.map((trace) => [trace.messageId, trace]));
  const checks = new Map(data.traces.flatMap((trace) => (trace.confirmationCheck ? [[trace.confirmationCheck.intentId, trace.confirmationCheck] as const] : [])));
  const byId = new Map((transfers.data ?? []).map((item) => [item.id, item]));
  const count = data.thread.messages.length;
  const lead = count === 1 ? t("admin.convd.leadOne", { user: data.userName }) : t("admin.convd.lead", { user: data.userName, count });

  return (
    <div className="stack stack--lg">
      <PageHeader back="/admin/conversations" title={data.thread.title} lead={lead} />
      <Section id="convd-transcript" title={t("admin.convd.transcript")}>
        {count === 0 ? <EmptyState icon="list" title={t("admin.convd.noMessages")} body={t("admin.convd.noMessagesBody")} /> : (
          <ol className="admin-transcript">
            {data.thread.messages.map((message) => (
              <li key={message.id} className="admin-turn" data-role={message.role}>
                <Message message={message} speaker={message.role === "REMI" ? t("admin.convd.remi") : data.userName} transfers={byId} checks={checks} />
                {message.role === "REMI" && <TurnTrace trace={traces.get(message.id)} messageId={message.id} />}
              </li>
            ))}
          </ol>
        )}
      </Section>
    </div>
  );
}

function Message({ message, speaker, transfers, checks }: {
  message: AgentMessage; speaker: string; transfers: Map<string, AdminTransaction>; checks: Map<string, Check>;
}) {
  const headingId = `message-${message.id}`;
  const texts = message.parts.flatMap((part) => (part.type === "TEXT" ? [part.text] : []));
  const cards = message.parts.flatMap((part) => (part.type === "CARD" ? [part.card] : []));
  return (
    <article className="admin-message card" aria-labelledby={headingId}>
      <h3 id={headingId} className="admin-message__who">
        {t("admin.convd.said", { speaker, time: formatClock(message.createdAt) })}
      </h3>
      {texts.map((text, index) => <p key={index} className="admin-message__text">{text}</p>)}
      {cards.length > 0 && (
        <ul className="admin-cards" aria-label={t("admin.convd.cards")}>
          {cards.map((card, index) => <li key={index} className="admin-card-summary"><CardSummary card={card} transfers={transfers} checks={checks} /></li>)}
        </ul>
      )}
    </article>
  );
}

function TransferRef({ id, transfers }: { id: string; transfers: Map<string, AdminTransaction> }) {
  const transfer = transfers.get(id);
  return (
    <>
      <Link className="admin-link" href={`/admin/transactions/${id}`}><code>{id}</code></Link>
      <span className="admin-card-summary__figures">
        {transfer
          ? t("admin.card.figures", { status: statusLabel(transfer.status), sent: formatMoney(transfer.sourceAmount), gets: formatMoney(transfer.targetAmount), recipient: transfer.recipientName })
          : transfers.size ? t("admin.card.notFound") : null}
      </span>
    </>
  );
}

function CardSummary({ card, transfers, checks }: { card: AgentCard; transfers: Map<string, AdminTransaction>; checks: Map<string, Check> }) {
  const type = <span className="admin-card-summary__type">{t(`admin.card.${card.kind}`)}</span>;
  switch (card.kind) {
    case "PAYMENT_SLIP": {
      const check = checks.get(card.intentId);
      return <>{type}<code>{card.intentId}</code>{check && <span className="admin-card-summary__figures">{t(check.match ? "admin.card.checked" : "admin.card.checkFailed")}</span>}</>;
    }
    case "STATUS_TIMELINE":
    case "RECEIPT":
      return <>{type}<TransferRef id={card.transferId} transfers={transfers} /></>;
    case "RATE_QUOTE":
      return <>{type}<code>{card.quoteId}</code></>;
    case "CLARIFY":
      return <>{type}<span>{card.question}</span><span className="admin-card-summary__figures">{t("admin.card.options", { options: card.options.map((option) => option.label).join(", ") })}</span></>;
    case "RECIPIENT_PICKER":
      return <>{type}<span>{t("admin.card.recipients", { ids: card.recipientIds.join(", ") })}</span></>;
    case "ACTIVITY":
      return <>{type}<span>{t("admin.card.activities", { ids: card.activityIds.join(", ") })}</span></>;
    case "HANDOFF":
      return <>{type}<span>{t("admin.card.action", { label: card.label, action: card.action })}</span></>;
  }
}

function TurnTrace({ trace, messageId }: { trace: AgentTrace | undefined; messageId: string }) {
  const headingId = `trace-${messageId}`;
  return (
    <section className="admin-trace" aria-labelledby={headingId}>
      <h4 id={headingId} className="admin-trace__title">{t("admin.turn.title")}</h4>
      {!trace ? <p>{t("admin.turn.noTrace")}</p> : (
        <>
          <dl className="admin-facts">
            <div className="admin-facts__item"><dt>{t("admin.turn.model")}</dt><dd><code>{trace.model}</code></dd></div>
            <div className="admin-facts__item"><dt>{t("admin.turn.firstToken")}</dt><dd>{t("admin.ms", { value: formatNumber(trace.firstTokenMs, 0) })}</dd></div>
            <div className="admin-facts__item"><dt>{t("admin.turn.latency")}</dt><dd>{t("admin.ms", { value: formatNumber(trace.latencyMs, 0) })}</dd></div>
            <div className="admin-facts__item"><dt>{t("admin.turn.tokens")}</dt><dd>{t("admin.turn.tokensValue", { input: formatNumber(trace.inputTokens, 0), output: formatNumber(trace.outputTokens, 0) })}</dd></div>
            <div className="admin-facts__item"><dt>{t("admin.turn.cost")}</dt><dd>{t("admin.turn.costValue", { cost: formatNumber(trace.costUsd, 4) })}</dd></div>
          </dl>
          <h5 className="admin-subhead">{t("admin.turn.tools")}</h5>
          {trace.toolCalls.length === 0 ? <p>{t("admin.turn.noTools")}</p> : (
            <ul className="admin-tools">
              {trace.toolCalls.map((call, index) => (
                <li key={index}>
                  <details className="admin-tool">
                    <summary className="admin-tool__summary">
                      <code>{call.name}</code><span className="admin-tool__time">{t("admin.ms", { value: formatNumber(call.durationMs, 0) })}</span>
                    </summary>
                    <div className="admin-tool__body">
                      <p className="admin-tool__label">{t("admin.turn.input")}</p>
                      <pre className="admin-json">{prettyJson(call.input)}</pre>
                      <p className="admin-tool__label">{t("admin.turn.output")}</p>
                      <pre className="admin-json">{prettyJson(call.output)}</pre>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
          <h5 className="admin-subhead">{t("admin.turn.check")}</h5>
          {trace.confirmationCheck ? <ConfirmationCheck check={trace.confirmationCheck} /> : <p>{t("admin.turn.noCheck")}</p>}
        </>
      )}
    </section>
  );
}

/** Match or no match, said in words, with its own mark and colour as well. */
function ConfirmationCheck({ check }: { check: Check }) {
  return (
    <div className="admin-check" data-match={check.match ? "true" : "false"}>
      <p className="admin-check__result">
        <AdminIcon name={check.match ? "check" : "cross"} size={20} />
        <strong>{t(check.match ? "admin.turn.match" : "admin.turn.noMatch")}</strong>
      </p>
      <p>{t(check.match ? "admin.turn.matchBody" : "admin.turn.noMatchBody")}</p>
      <dl className="admin-facts">
        <div className="admin-facts__item"><dt>{t("admin.turn.intent")}</dt><dd><code>{check.intentId}</code></dd></div>
        <div className="admin-facts__item"><dt>{t("admin.turn.slipHash")}</dt><dd><code>{check.slipHash}</code></dd></div>
        <div className="admin-facts__item"><dt>{t("admin.turn.executedHash")}</dt><dd><code>{check.executedHash}</code></dd></div>
      </dl>
    </div>
  );
}

