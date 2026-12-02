"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef } from "react";
import { Button, ButtonLink, ErrorState, Icon } from "@/components/ui";
import type { AgentMessage, AgentStatus } from "@/lib/api";
import { t } from "@/messages/en";
import { CardView } from "./cards";
import { Composer } from "./composer";
import { RemiHello } from "./hello";
import { RemiHomePanels } from "./home-panels";
import { RemiMark } from "./remi-mark";
import { useThread } from "./thread-state";

type Row = { key: string; message: AgentMessage; streaming: boolean };

/** Space kept above a reply shown from its top, and above the composer. */
const SCROLL_GAP = 16;

/** Where each slip's latest card is, so an updated slip is shown once, at its newest place. */
function latestSlips(rows: Row[]): Map<string, string> {
  const latest = new Map<string, string>();
  for (const row of rows) {
    row.message.parts.forEach((part, index) => {
      if (part.type === "CARD" && part.card.kind === "PAYMENT_SLIP") latest.set(part.card.intentId, `${row.key}:${index}`);
    });
  }
  return latest;
}

function textOf(message: AgentMessage | undefined): string | null {
  if (!message || message.role !== "USER") return null;
  return message.parts.map((part) => (part.type === "TEXT" ? part.text : "")).join(" ").trim();
}

/**
 * The conversation: messages, the reply as it streams, and the composer. Suggestions belong to
 * the greeting of an empty conversation; once the user has asked, Remi's own cards offer the next
 * choices. The finished reply is announced once through a polite live region, never word by word.
 *
 * Scrolling follows the reader: a short reply keeps the end of the conversation in view; a reply
 * taller than the space above the composer (a payment slip) is shown from its top, so the slip is
 * read in order and Confirm is reached by reading, not found first.
 */
export function ThreadView({ status, statusError, onRetryStatus }: { status: AgentStatus | undefined; statusError: Error | null; onRetryStatus: () => void }) {
  const state = useThread();
  const { thread, pending, failure, busy, keyFor } = state;
  const end = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);

  const rows: Row[] = useMemo(() => {
    const stored = (thread?.messages ?? []).map((message) => ({ key: keyFor(message), message, streaming: false }));
    if (!pending) return stored;
    const extra: Row[] = [{ key: `${pending.key}-user`, message: pending.user, streaming: false }];
    extra.push({ key: pending.key, message: pending.remi ?? { id: `${pending.key}-typing`, role: "REMI", createdAt: pending.user.createdAt, parts: [] }, streaming: pending.streaming });
    return [...stored, ...extra];
  }, [thread, pending, keyFor]);
  const slips = useMemo(() => latestSlips(rows), [rows]);

  // Follow the conversation while the reader is at the end, as text streams in and cards load;
  // leave them where they are once they scroll up to read.
  const anchored = useRef<string | null>(null);
  const follow = useCallback(() => {
    // An empty conversation is Remi's home: it opens at the top, with nothing to follow yet.
    if (!document.querySelector(".remi-messages")) return;
    const replies = document.querySelectorAll<HTMLElement>(".remi-messages > .remi-msg--remi");
    const reply = replies[replies.length - 1];
    const dock = document.querySelector<HTMLElement>(".remi-dock");
    const room = (dock?.getBoundingClientRect().top ?? window.innerHeight) - SCROLL_GAP * 2;
    if (reply && reply.getBoundingClientRect().height > room) {
      const key = reply.dataset.row ?? null;
      if (anchored.current !== key) {
        anchored.current = key;
        window.scrollTo({ top: reply.getBoundingClientRect().top + window.scrollY - SCROLL_GAP });
      }
      return;
    }
    window.scrollTo({ top: document.documentElement.scrollHeight });
  }, []);
  useEffect(() => {
    const onScroll = () => {
      const remaining = document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
      nearBottom.current = remaining < 160;
    };
    const observer = new ResizeObserver(() => { if (nearBottom.current) follow(); });
    if (end.current?.parentElement) observer.observe(end.current.parentElement);
    window.addEventListener("scroll", onScroll, { passive: true });
    follow();
    return () => { observer.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, [state.loading, follow]);
  const lastLength = rows.reduce((sum, row) => sum + row.message.parts.length + (row.message.parts.at(-1)?.type === "TEXT" ? (row.message.parts.at(-1) as { text: string }).text.length : 0), 0);
  useEffect(() => {
    if (nearBottom.current) follow();
  }, [lastLength, follow]);
  // A new message is the reader's own doing (they sent one, or confirmed a slip): follow it.
  useEffect(() => { follow(); }, [rows.length, follow]);

  const unavailable = status?.available === false || failure?.fallback === true;
  const empty = rows.length === 0;
  const suggestions = empty && !unavailable && !busy && status?.suggestions.length ? status.suggestions : [];

  if (state.loading) {
    return (
      <div className="remi-thread">
        <div className="remi-thread__skeleton" role="status" aria-label={t("remi.loading")}>
          <span className="skeleton remi-skeleton__bubble remi-skeleton__bubble--user" />
          <span className="skeleton remi-skeleton__bubble" />
          <span className="skeleton remi-skeleton__card" />
        </div>
      </div>
    );
  }
  if (state.error) {
    return <div className="remi-thread"><ErrorState title={t("remi.loadFailed")} error={state.error} onRetry={state.retryLoad} /></div>;
  }

  return (
    <div className="remi-thread">
      {empty ? (
        <RemiHello home={<RemiHomePanels onAsk={(text) => void state.send(text)} disabled={unavailable || busy} />} suggestions={suggestions.length > 0 && (
          <div className="remi-chips remi-suggestions" role="group" aria-label={t("remi.meet.try")}>
            {suggestions.map((suggestion) => (
              <button key={suggestion} type="button" className="remi-chip remi-chip--suggestion" onClick={() => void state.send(suggestion)}>{suggestion}</button>
            ))}
          </div>
        )} />
      ) : (
        <>
        <h2 className="sr-only">{t("remi.conversation")}</h2>
        <ol className="remi-messages" aria-label={t("remi.conversation")}>
          {rows.map((row, index) => {
            const answer = textOf(rows[index + 1]?.message);
            return <MessageRow key={row.key} row={row} answer={answer} slips={slips} />;
          })}
        </ol>
        </>
      )}

      {failure && !failure.fallback && (
        <div className="notice notice--negative remi-failure" role="alert">
          <div className="notice__body">
            <p className="bold text-primary">{t("remi.stream.failed")}</p>
            <p>{failure.message}</p>
            <div><Button variant="neutral" size="sm" onClick={() => void state.send(failure.text, failure.value)}>{t("remi.stream.retry")}</Button></div>
          </div>
        </div>
      )}
      {unavailable && (
        <div className="notice notice--caution remi-failure" role="status">
          <div className="notice__body">
            <p className="bold text-primary">{t("remi.unavailable.title")}</p>
            <p>{failure?.fallback ? failure.message : t("remi.unavailable.body")}</p>
            <div><ButtonLink href="/send" size="sm"><Icon name="out" />{t("remi.unavailable.action")}</ButtonLink></div>
          </div>
        </div>
      )}
      {statusError && !unavailable && (
        <div className="notice remi-failure" role="status">
          <div className="notice__body">
            <p>{t("remi.statusFailed")}</p>
            <div className="remi-card__actions">
              <ButtonLink href="/send" variant="secondary" size="sm">{t("remi.unavailable.action")}</ButtonLink>
              <Button variant="neutral" size="sm" onClick={onRetryStatus}>{t("common.retry")}</Button>
            </div>
          </div>
        </div>
      )}
      <div ref={end} className="remi-thread__end" />

      <div className="remi-dock">
        <Composer onSend={(text) => void state.send(text)} busy={busy} disabled={unavailable} autoFocus={empty} />
      </div>
      <p className="sr-only" role="status" aria-live="polite">{state.announcement}</p>
    </div>
  );
}

function MessageRow({ row, answer, slips }: { row: Row; answer: string | null; slips: Map<string, string> }) {
  const { message, streaming } = row;
  if (message.role === "USER") {
    const text = message.parts.map((part) => (part.type === "TEXT" ? part.text : "")).join(" ");
    return (
      <li className="remi-msg remi-msg--user">
        <p className="remi-bubble remi-bubble--user"><span className="sr-only">{t("remi.speakerYou")} </span>{text}</p>
      </li>
    );
  }
  const typing = streaming && (message.parts.length === 0 || message.parts.at(-1)?.type === "TEXT");
  return (
    <li className="remi-msg remi-msg--remi" data-row={row.key} aria-busy={streaming || undefined}>
      <RemiMark />
      <div className="remi-msg__body">
        <span className="sr-only">{t("remi.speakerRemi")} </span>
        {message.parts.map((part, index) => (
          <Fragment key={index}>
            {part.type === "TEXT"
              ? <div className="remi-bubble">{part.text.split(/\n{2,}/).map((paragraph, at) => <p key={at}>{paragraph}</p>)}</div>
              : <CardView card={part.card} answer={answer} latest={part.card.kind !== "PAYMENT_SLIP" || slips.get(part.card.intentId) === `${row.key}:${index}`} streaming={streaming} />}
          </Fragment>
        ))}
        {typing && (
          <span className="remi-typing" aria-hidden="true"><span /><span /><span /></span>
        )}
      </div>
    </li>
  );
}
