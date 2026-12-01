"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api, type AgentMessage, type AgentPart, type AgentThreadDetail } from "@/lib/api";

/** A turn being streamed: the user's words at once, Remi's text and cards as they arrive. */
export type PendingTurn = {
  key: string;
  user: AgentMessage;
  remi: AgentMessage | null;
  streaming: boolean;
};

export type StreamFailure = { message: string; fallback: boolean; text: string; value?: string };

export type ThreadState = {
  /** null while there is no thread yet (a new conversation before its first message). */
  threadId: string | null;
  thread: AgentThreadDetail | null;
  loading: boolean;
  error: Error | null;
  pending: PendingTurn | null;
  failure: StreamFailure | null;
  /** The finished reply, read once by the polite live region. */
  announcement: string;
  busy: boolean;
  /** A stable React key for a stored message, so a streamed message keeps its cards mounted. */
  keyFor: (message: AgentMessage) => string;
  send: (text: string, value?: string) => Promise<void>;
  /**
   * Loads the thread again. `announce` reads Remi's new messages through the live region;
   * `until` keeps trying (a few times, a second apart) until the backend's update is in.
   */
  reload: (options?: { announce?: boolean; until?: (thread: AgentThreadDetail) => boolean }) => Promise<AgentThreadDetail | null>;
  retryLoad: () => void;
  /** The transfer whose live timeline should take focus when it appears (after the PIN). */
  focusTransferId: string | null;
  focusTransfer: (transferId: string | null) => void;
};

const ThreadContext = createContext<ThreadState | null>(null);

export function useThread(): ThreadState {
  const value = useContext(ThreadContext);
  if (!value) throw new Error("useThread must be used inside ThreadProvider");
  return value;
}

/** Plain text of a reply for the live region: its text parts, in order. */
function spokenText(message: AgentMessage): string {
  return message.parts.filter((part): part is Extract<AgentPart, { type: "TEXT" }> => part.type === "TEXT").map((part) => part.text).join(" ");
}

let localCounter = 0;

/**
 * Holds one conversation: loads it, sends messages, streams Remi's reply and swaps in the stored
 * messages when the reply is done. A new conversation is created on its first message.
 */
export function ThreadProvider({ threadId: initialId, onCreated, onTurnDone, children }: {
  threadId: string | null;
  onCreated?: (threadId: string) => void;
  /** After each finished reply, with the thread's id. */
  onTurnDone?: (threadId: string) => void;
  children: ReactNode;
}) {
  const [threadId, setThreadId] = useState(initialId);
  const [thread, setThread] = useState<AgentThreadDetail | null>(null);
  const [loading, setLoading] = useState(initialId !== null);
  const [error, setError] = useState<Error | null>(null);
  const [pending, setPending] = useState<PendingTurn | null>(null);
  const [failure, setFailure] = useState<StreamFailure | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const keys = useRef(new Map<string, string>());
  const idRef = useRef(initialId);
  const [loadTick, setLoadTick] = useState(0);

  // Set when this provider created the thread itself: it already holds it, and the reply is streaming.
  const created = useRef<string | null>(null);

  useEffect(() => {
    if (!initialId) return;
    if (created.current === initialId && loadTick === 0) return;
    let current = true;
    api.getThread(initialId).then(
      (detail) => { if (current) { setThread(detail); setError(null); setLoading(false); } },
      (reason: unknown) => { if (current) { setError(reason instanceof Error ? reason : new Error(String(reason))); setLoading(false); } },
    );
    return () => { current = false; };
  }, [initialId, loadTick]);

  const threadRef = useRef<AgentThreadDetail | null>(null);
  useEffect(() => { threadRef.current = thread; }, [thread]);
  const [focusTransferId, focusTransfer] = useState<string | null>(null);

  const reload = useCallback(async (options: { announce?: boolean; until?: (thread: AgentThreadDetail) => boolean } = {}) => {
    const id = idRef.current;
    if (!id) return null;
    const known = new Set((threadRef.current?.messages ?? []).map((message) => message.id));
    let detail: AgentThreadDetail | null = null;
    for (let attempt = 0; attempt < (options.until ? 4 : 1); attempt++) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 1000));
      try {
        detail = await api.getThread(id);
      } catch {
        continue;
      }
      if (!options.until || options.until(detail)) break;
    }
    if (!detail) return null;
    setThread(detail);
    if (options.announce) {
      const fresh = detail.messages.filter((message) => message.role === "REMI" && !known.has(message.id)).map(spokenText).join(" ");
      if (fresh) setAnnouncement(fresh);
    }
    return detail;
  }, []);

  const send = useCallback(async (text: string, value?: string) => {
    const words = text.trim();
    if (!words) return;
    setFailure(null);
    let id = idRef.current;
    const key = `turn-${++localCounter}`;
    const user: AgentMessage = { id: `local-${key}`, role: "USER", createdAt: new Date().toISOString(), parts: [{ type: "TEXT", text: words }] };
    setPending({ key, user, remi: null, streaming: true });
    try {
      if (!id) {
        const fresh = await api.createThread();
        id = fresh.id;
        idRef.current = id;
        created.current = id;
        setThreadId(id);
        setThread(fresh);
        onCreated?.(id);
      }
      let remi: AgentMessage = { id: `local-${key}-remi`, role: "REMI", createdAt: new Date().toISOString(), parts: [] };
      let done: AgentMessage | null = null;
      for await (const event of api.sendAgentMessage({ threadId: id, text: words, ...(value ? { value } : {}) })) {
        if (event.type === "TEXT") {
          const parts = [...remi.parts];
          const last = parts[parts.length - 1];
          if (last?.type === "TEXT") parts[parts.length - 1] = { type: "TEXT", text: last.text + event.delta };
          else parts.push({ type: "TEXT", text: event.delta.trimStart() });
          remi = { ...remi, parts };
        } else if (event.type === "CARD") {
          remi = { ...remi, parts: [...remi.parts, { type: "CARD", card: event.card }] };
        } else if (event.type === "DONE") {
          done = event.message;
          remi = event.message;
        } else if (event.type === "ERROR") {
          setFailure({ message: event.message, fallback: event.fallback, text: words, value });
          break;
        }
        setPending({ key, user, remi: remi.parts.length ? remi : null, streaming: !done });
      }
      if (done) {
        keys.current.set(done.id, key);
        const detail = await api.getThread(id).catch(() => null);
        if (detail) {
          // The stored copy of the user's message takes the optimistic one's key.
          const index = detail.messages.findIndex((message) => message.id === done!.id);
          const userCopy = index > 0 ? detail.messages[index - 1] : undefined;
          if (userCopy?.role === "USER") keys.current.set(userCopy.id, `${key}-user`);
          setThread(detail);
          setPending(null);
        } else {
          setThread((previous) => previous && { ...previous, messages: [...previous.messages, user, done!] });
          setPending(null);
        }
        setAnnouncement(spokenText(done));
        onTurnDone?.(id);
      } else {
        // An error ended the stream: keep the user's words on screen with the failure under them.
        await reload();
        setPending(null);
      }
    } catch (reason) {
      setFailure({ message: reason instanceof Error ? reason.message : String(reason), fallback: false, text: words, value });
      setPending(null);
    }
  }, [onCreated, onTurnDone, reload]);

  const keyFor = useCallback((message: AgentMessage) => keys.current.get(message.id) ?? message.id, []);

  const state: ThreadState = {
    threadId, thread, loading, error, pending, failure, announcement,
    busy: pending?.streaming ?? false,
    keyFor, send, reload, focusTransferId, focusTransfer,
    retryLoad: () => { setLoading(true); setError(null); setLoadTick((tick) => tick + 1); },
  };
  return <ThreadContext.Provider value={state}>{children}</ThreadContext.Provider>;
}
