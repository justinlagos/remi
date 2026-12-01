import { appendAgentMessage, appendAgentTrace, currentUser, findThread, nextId, readStore } from "./mock-store";
import { ApiError, type AgentEvent, type AgentMessage, type AgentMessageRequest } from "./types";

/**
 * Placeholder for Remi, the demo agent, in mock mode. It stores the user's message and answers
 * with one line of text. The real demo agent replaces this file: it must use only public `mockApi`
 * methods (quotes, payment intents, transfers) plus the store's thread and trace helpers
 * (`appendAgentMessage`, `appendAgentTrace`), so every figure on its cards comes from the platform.
 */
export async function* mockAgentReply(request: AgentMessageRequest): AsyncGenerator<AgentEvent> {
  const thread = findThread(request.threadId);
  if (!thread || thread.userId !== currentUser().id) throw new ApiError("Conversation was not found.", 404);
  const started = Date.now();
  const user: AgentMessage = {
    id: nextId("msg"), role: "USER", createdAt: new Date().toISOString(),
    parts: [{ type: "TEXT", text: request.text }],
  };
  appendAgentMessage(thread.id, user);
  if (!readStore().controls.agentAvailable) {
    yield { type: "ERROR", message: "Remi is not available right now. You can still send money from the Send money screen.", fallback: true };
    return;
  }
  const text = "I can't do that yet in this demo. Use Send money to make a payment.";
  await pause(300);
  yield { type: "TEXT", delta: text };
  const reply: AgentMessage = { id: nextId("msg"), role: "REMI", createdAt: new Date().toISOString(), parts: [{ type: "TEXT", text }] };
  appendAgentMessage(thread.id, reply);
  appendAgentTrace(thread.id, {
    messageId: reply.id, model: "remi-placeholder", latencyMs: Date.now() - started, firstTokenMs: Date.now() - started,
    inputTokens: request.text.length, outputTokens: text.length, costUsd: 0, toolCalls: [], confirmationCheck: null,
  });
  yield { type: "DONE", message: reply };
}

const pause = (ms: number) => (typeof window === "undefined" ? Promise.resolve() : new Promise<void>((resolve) => setTimeout(resolve, ms)));
