import { z } from "zod";
import {
  Activity, ActivityPage, AgentEvent, AgentStatus, AgentThread, AgentThreadDetail, ApiError, AppNotification, AuthApiError,
  AuthChallenge, AuthErrorBody, AuthResult, ConfirmErrorBody, Corridor, CorridorRate, DemoCard, Environment, Kyc, MfaEnrolment,
  NameCheck, Onboarding, PaymentApiError, PaymentIntent, PaymentMethod, Profile, Quote, Receipt, Recipient, RecipientRequirements,
  RecoveryCodes, SecuritySettings, Session, TransferDetail,
  type ActivityQuery, type AgentMessageRequest, type QuoteRequest, type RecipientRequest, type RemiApi,
} from "./types";

/**
 * HTTP implementation of the contract. Endpoint paths are listed in the README. Every response is
 * validated against its schema. Auth: requests send cookies. To use a bearer token instead, set it
 * in `headers()`.
 */
const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");
const id = encodeURIComponent;

function headers(body?: BodyInit | null): HeadersInit {
  // FormData sets its own multipart content type with the boundary.
  return body instanceof FormData ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" };
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(base + path, { credentials: "include", ...init, headers: { ...headers(init?.body), ...init?.headers } });
  } catch {
    throw new ApiError("The server could not be reached.");
  }
}

function parse<S extends z.ZodType>(schema: S, path: string, data: unknown): z.infer<S> {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    console.error(`[remi] ${path} did not match the contract`, parsed.error.issues);
    throw new ApiError("The server sent data this app does not understand.");
  }
  return parsed.data;
}

async function request<S extends z.ZodType>(schema: S, path: string, init?: RequestInit): Promise<z.infer<S>> {
  const response = await send(path, init);
  if (!response.ok) throw new ApiError(`Request failed (${response.status}).`, response.status);
  return parse(schema, path, await response.json());
}

/** For endpoints that answer with no body, such as 204. */
async function requestEmpty(path: string, init?: RequestInit): Promise<void> {
  const response = await send(path, init);
  if (!response.ok) throw new ApiError(`Request failed (${response.status}).`, response.status);
}

const qs = (params: Record<string, string | number | null | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value != null && value !== "") search.set(key, String(value));
  const text = search.toString();
  return text ? `?${text}` : "";
};

const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const post = (body?: unknown) => json("POST", body);

export const httpApi: RemiApi = {
  getSession: () => request(Session, "/session"),
  getCurrencies: () => request(z.array(z.string()), "/currencies"),
  getActivities: (query: ActivityQuery = {}) =>
    request(ActivityPage, "/activities" + qs({
      search: query.search, statuses: query.statuses?.join(","), currency: query.currency,
      cursor: query.cursor, size: query.size,
    })),
  getActivity: (activityId) => request(Activity, `/activities/${id(activityId)}`),
  getRecipients: (search) => request(z.array(Recipient), "/recipients" + qs({ search })),
  getRecipient: (recipientId) => request(Recipient, `/recipients/${id(recipientId)}`),
  createQuote: (body: QuoteRequest) => request(Quote, "/quotes", post(body)),
  cancelTransfer: (transferId) => request(Activity, `/transfers/${id(transferId)}/cancel`, post()),

  getRecipientRequirements: (currency, payoutType) => request(RecipientRequirements, "/recipient-requirements" + qs({ currency, payoutType })),
  checkRecipientName: (body: RecipientRequest) => request(NameCheck, "/recipients/check", post(body)),
  createRecipient: (body: RecipientRequest) => request(Recipient, "/recipients", post(body)),
  updateRecipient: (recipientId, body) => request(Recipient, `/recipients/${id(recipientId)}`, json("PUT", body)),
  deleteRecipient: (recipientId) => requestEmpty(`/recipients/${id(recipientId)}`, { method: "DELETE" }),

  login: (body) => authRequest(AuthResult, "/auth/login", body),
  completeChallenge: (body) => authRequest(AuthResult, "/auth/challenge", body),
  resendChallenge: (body) => authRequest(AuthChallenge, "/auth/challenge/resend", body),
  register: (body) => authRequest(AuthResult, "/auth/register", body),
  logout: () => requestEmpty("/auth/logout", post()),

  getEnvironment: () => request(Environment, "/environment"),
  getCorridors: () => request(z.array(Corridor), "/corridors"),
  getCorridorRates: () => request(z.array(CorridorRate), "/corridors/rates"),
  getQuote: (quoteId) => request(Quote, `/quotes/${id(quoteId)}`),

  getPaymentMethods: () => request(z.array(PaymentMethod), "/payment-methods"),
  getDemoCards: () => request(z.array(DemoCard), "/payment-methods/demo-cards"),
  addPaymentMethod: (body) => request(PaymentMethod, "/payment-methods", post(body)),
  removePaymentMethod: (methodId) => requestEmpty(`/payment-methods/${id(methodId)}`, { method: "DELETE" }),
  setDefaultPaymentMethod: (methodId) => request(PaymentMethod, `/payment-methods/${id(methodId)}/default`, post()),

  createPaymentIntent: (body) => request(PaymentIntent, "/payment-intents", post(body)),
  getPaymentIntent: (intentId) => request(PaymentIntent, `/payment-intents/${id(intentId)}`),
  updatePaymentIntent: (intentId, body) => request(PaymentIntent, `/payment-intents/${id(intentId)}`, json("PATCH", body)),
  refreshPaymentIntent: (intentId) => request(PaymentIntent, `/payment-intents/${id(intentId)}/refresh`, post()),
  cancelPaymentIntent: (intentId) => request(PaymentIntent, `/payment-intents/${id(intentId)}/cancel`, post()),
  confirmPaymentIntent: ({ intentId, ...body }) => confirmRequest(`/payment-intents/${id(intentId)}/confirm`, body),

  getTransfer: (transferId) => request(TransferDetail, `/transfers/${id(transferId)}`),
  subscribeTransfer: (transferId, onUpdate) => subscribeTransfer(transferId, onUpdate),
  repeatTransfer: (transferId) => request(PaymentIntent, `/transfers/${id(transferId)}/repeat`, post()),
  getReceipt: (transferId) => request(Receipt, `/transfers/${id(transferId)}/receipt`),

  getKyc: () => request(Kyc, "/kyc"),
  submitKyc: ({ documentType, document, selfie }) => {
    const form = new FormData();
    form.set("documentType", documentType);
    form.set("document", document);
    form.set("selfie", selfie);
    return request(Kyc, "/kyc", { method: "POST", body: form });
  },

  getSecurity: () => request(SecuritySettings, "/security"),
  setPin: (pin) => request(SecuritySettings, "/security/pin", json("PUT", { pin })),
  startMfaEnrolment: () => request(MfaEnrolment, "/security/mfa/enrolment", post()),
  confirmMfaEnrolment: (code) => request(RecoveryCodes, "/security/mfa/enrolment/confirm", post({ code })),
  getOnboarding: () => request(Onboarding, "/onboarding"),
  completeOnboardingStep: (step) => request(Onboarding, `/onboarding/steps/${id(step)}/complete`, post()),
  getProfile: () => request(Profile, "/profile"),
  updatePreferences: (body) => request(Profile, "/profile/preferences", json("PATCH", body)),

  getNotifications: () => request(z.array(AppNotification), "/notifications"),
  markNotificationsRead: (ids) => requestEmpty("/notifications/read", post(ids ? { ids } : {})),

  getAgentStatus: () => request(AgentStatus, "/agent/status"),
  getThreads: (search) => request(z.array(AgentThread), "/agent/threads" + qs({ search })),
  createThread: () => request(AgentThreadDetail, "/agent/threads", post()),
  getThread: (threadId) => request(AgentThreadDetail, `/agent/threads/${id(threadId)}`),
  sendAgentMessage: (body) => agentStream(body),
};

/* ------------------------------------------------------------------------------------
 * Auth
 *
 * The backend sets and clears an HTTP-only session cookie in its responses. Nothing here
 * reads or stores a token; every request keeps using `credentials: "include"`.
 * ---------------------------------------------------------------------------------- */

/**
 * Like `request`, but a failed response becomes an AuthApiError carrying the optional
 * error body (attempts left, locked until) so the screens can warn before a lock.
 */
async function authRequest<S extends z.ZodType>(schema: S, path: string, body: unknown): Promise<z.infer<S>> {
  const response = await send(path, post(body));
  if (!response.ok) {
    const info = AuthErrorBody.safeParse(await response.json().catch(() => null));
    throw new AuthApiError(`Request failed (${response.status}).`, response.status, info.success ? info.data : {});
  }
  return parse(schema, path, await response.json());
}

/* ------------------------------------------------------------------------------------
 * Remi Boost: confirming a slip, live transfer status, the agent's streamed reply
 * ---------------------------------------------------------------------------------- */

/** A refused confirmation carries a ConfirmErrorBody, which becomes a PaymentApiError the confirm sheet reacts to. */
async function confirmRequest(path: string, body: { confirmationHash: string; pin: string; mfaCode?: string }): Promise<TransferDetail> {
  const response = await send(path, post(body));
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    const info = ConfirmErrorBody.safeParse(data);
    const message = typeof (data as { message?: unknown } | null)?.message === "string" ? (data as { message: string }).message : `Request failed (${response.status}).`;
    if (info.success) throw new PaymentApiError(message, response.status, info.data);
    throw new ApiError(message, response.status);
  }
  return parse(TransferDetail, path, await response.json());
}

const POLL_MS = 2000;

/**
 * Live status from `GET /transfers/:id/events` (server-sent events, each `data:` a TransferDetail).
 * If the stream fails, falls back to polling `GET /transfers/:id` every 2 seconds.
 */
function subscribeTransfer(transferId: string, onUpdate: (transfer: TransferDetail) => void): () => void {
  const path = `/transfers/${id(transferId)}/events`;
  let stopped = false;
  let source: EventSource | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let last = "";
  const deliver = (transfer: TransferDetail) => {
    const key = `${transfer.status}|${transfer.refund?.status ?? ""}|${transfer.updatedAt}`;
    if (key === last || stopped) return;
    last = key;
    onUpdate(transfer);
  };
  const poll = () => {
    if (timer !== null || stopped) return;
    const tick = () => { httpApi.getTransfer(transferId).then(deliver, () => undefined); };
    tick();
    timer = setInterval(tick, POLL_MS);
  };
  if (typeof EventSource === "undefined") {
    poll();
  } else {
    source = new EventSource(base + path, { withCredentials: true });
    source.onmessage = (event) => {
      try { deliver(parse(TransferDetail, path, JSON.parse(event.data as string))); } catch { /* logged by parse; keep listening */ }
    };
    source.onerror = () => { source?.close(); source = null; poll(); };
  }
  return () => {
    stopped = true;
    source?.close();
    if (timer !== null) clearInterval(timer);
  };
}

/**
 * Posts the user's message and reads the `text/event-stream` answer: each `data:` line is one
 * AgentEvent, validated with the schema. A broken stream ends with an ERROR event that offers the
 * classic screens instead.
 */
async function* agentStream({ threadId, ...body }: AgentMessageRequest): AsyncGenerator<AgentEvent> {
  const path = `/agent/threads/${id(threadId)}/messages`;
  const response = await send(path, { ...post(body), headers: { accept: "text/event-stream" } });
  if (!response.ok || !response.body) throw new ApiError(`Request failed (${response.status}).`, response.status);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      let end: number;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, end).replace(/\r$/, "");
        buffer = buffer.slice(end + 1);
        const event = streamEvent(path, line);
        if (event) yield event;
      }
    }
    const event = streamEvent(path, buffer.trim());
    if (event) yield event;
  } catch (reason) {
    if (reason instanceof ApiError) throw reason;
    yield { type: "ERROR", message: "The connection to Remi was lost.", fallback: true };
  } finally {
    reader.releaseLock();
  }
}

function streamEvent(path: string, line: string): AgentEvent | null {
  if (!line.startsWith("data:")) return null;
  const data = line.slice(5).trim();
  if (!data) return null;
  let value: unknown;
  try { value = JSON.parse(data); } catch { throw new ApiError("The server sent data this app does not understand."); }
  return parse(AgentEvent, path, value);
}
