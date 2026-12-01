import {
  ProviderControls,
  type AdminApi, type AdminChallenge, type AdminConversation, type AdminConversationDetail, type AdminSession,
  type AdminTransaction, type AdminTransactionDetail, type AdminTransactionQuery, type AdminUser, type ProviderCall,
} from "./admin";
import {
  amlResult, agentTraces, appendProviderCall, decideReview as decideStoredReview, findThread, findTransfer, findUser,
  getProviderControls, journalLines, kycView, messageText, now, outboxMessages, providerCalls, readStore,
  setProviderControls as setStoredControls, storeTransfers, storeUsers, transferStatus, transferView, usageThisMonthUsd,
  type StoredThread, type StoredTransfer,
} from "./mock-store";
import { ApiError, AuthApiError, type AgentThreadDetail } from "./types";

/**
 * The admin mock (Remi Boost operations and compliance), on the same store as the customer mock
 * (`mock-store.ts`). Customer screens and these screens share one browser tab, so a demo can send
 * money as the user and watch it here. Every name and figure is invented sample data.
 *
 * Sign in: `admin@remi.test`, `demo-password`, then the authenticator code `123456`. The admin's
 * signed-in flag is its own sessionStorage key, separate from the customer's. Outside a browser
 * (unit tests in Node) it lives in memory and starts signed out. Every data call needs it and
 * answers 401 without it, the way a backend refuses a request without an admin session.
 */

const hasBrowser = () => typeof window !== "undefined";
const delay = <T,>(value: T, ms = 250) => (hasBrowser() ? new Promise<T>((resolve) => setTimeout(() => resolve(value), ms)) : Promise.resolve(value));
const later = async <T,>(work: () => T, ms = 250): Promise<T> => { await delay(null, ms); return work(); };

/** sessionStorage key for the admin's signed-in flag: "1", or the key is absent. */
export const ADMIN_SESSION_KEY = "remi.mock.admin.signedIn";

/** Shown on the admin sign-in screen in mock mode only. Not real credentials. */
export const adminMockDemo = { email: "admin@remi.test", password: "demo-password", code: "123456", maxCodeAttempts: 5 } as const;

const ADMIN: AdminSession = { id: "adm_1", name: "Alex Operator", email: adminMockDemo.email };

let memorySignedIn = false;

function signedIn(): boolean {
  if (!hasBrowser()) return memorySignedIn;
  try { return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === "1"; } catch { return false; }
}

function setSignedIn(value: boolean) {
  if (!hasBrowser()) { memorySignedIn = value; return; }
  try {
    if (value) window.sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
    else window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch { /* storage blocked: the admin stays signed out */ }
}

function requireAdmin() {
  if (!signedIn()) throw new ApiError("You are not signed in to admin.", 401);
}

/** Runs `work` for a signed-in admin only, after the mock's network pause. */
const guarded = <T,>(work: () => T, ms?: number) => later(() => { requireAdmin(); return work(); }, ms);

/* ------------------------------------------------------------------------------------
 * Sign in: a password, then always an authenticator code. Challenges live in memory.
 * ---------------------------------------------------------------------------------- */

const challenges = new Map<string, { failures: number }>();
let challengeCount = 0;

async function adminLogin(request: { email: string; password: string }): Promise<AdminChallenge> {
  await delay(null, 400);
  const email = request.email?.trim().toLowerCase() ?? "";
  if (email !== adminMockDemo.email || request.password !== adminMockDemo.password) {
    throw new AuthApiError("That email or password is not right.", 401);
  }
  const challengeId = `achl_${++challengeCount}`;
  challenges.set(challengeId, { failures: 0 });
  return { status: "CHALLENGE", challengeId };
}

/** A wrong code says how many tries are left; the last wrong one ends the challenge (410). */
async function completeAdminLogin(request: { challengeId: string; code: string }): Promise<AdminSession> {
  await delay(null, 400);
  const pending = challenges.get(request.challengeId);
  if (!pending) throw new AuthApiError("This sign-in has expired. Start again.", 410);
  if (request.code?.trim() !== adminMockDemo.code) {
    pending.failures += 1;
    const left = adminMockDemo.maxCodeAttempts - pending.failures;
    if (left <= 0) {
      challenges.delete(request.challengeId);
      throw new AuthApiError("Too many wrong codes. Start again.", 410);
    }
    throw new AuthApiError("That code is not right.", 422, { attemptsRemaining: left });
  }
  challenges.delete(request.challengeId);
  setSignedIn(true);
  return { ...ADMIN };
}

/* ------------------------------------------------------------------------------------
 * Views on the store
 * ---------------------------------------------------------------------------------- */

const iso = (ms: number) => new Date(ms).toISOString();
const matches = (needle: string, ...values: Array<string | null | undefined>) => values.some((value) => (value ?? "").toLowerCase().includes(needle));

function userView(user: ReturnType<typeof storeUsers>[number]): AdminUser {
  const kyc = kycView(user);
  return {
    id: user.id, name: user.name, email: user.email, country: user.country, kycTier: kyc.tier, kycStatus: kyc.status,
    createdAt: user.createdAt, transfersThisMonth: { amount: usageThisMonthUsd(user.id), currency: "USD" },
  };
}

function summaryView(transfer: StoredTransfer): AdminTransaction {
  return {
    id: transfer.id, userId: transfer.userId, userName: findUser(transfer.userId)?.name ?? "", recipientName: transfer.recipient.name,
    status: transferStatus(transfer), channel: transfer.channel, sourceAmount: transfer.sourceAmount, targetAmount: transfer.targetAmount,
    aml: amlResult(transfer.id).status, createdAt: iso(transfer.createdAt),
  };
}

function detailView(transfer: StoredTransfer): AdminTransactionDetail {
  return {
    summary: summaryView(transfer), transfer: transferView(transfer), providerTrace: providerCalls(transfer.id),
    journal: journalLines(transfer.id), aml: amlResult(transfer.id),
  };
}

function storedTransfer(id: string): StoredTransfer {
  const transfer = findTransfer(id);
  if (!transfer) throw new ApiError("Transfer was not found.", 404);
  return transfer;
}

function transactions(query: AdminTransactionQuery = {}): AdminTransaction[] {
  const needle = query.search?.trim().toLowerCase();
  return storeTransfers().map(summaryView).filter((item) =>
    (!needle || matches(needle, item.id, item.userName, item.recipientName, findTransfer(item.id)?.reference)) &&
    (!query.statuses?.length || query.statuses.includes(item.status)) &&
    (!query.aml?.length || query.aml.includes(item.aml)));
}

function threadDetail(thread: StoredThread): AgentThreadDetail {
  const last = [...thread.messages].reverse().map(messageText).find(Boolean) ?? "";
  return {
    id: thread.id, title: thread.title, updatedAt: thread.updatedAt,
    preview: last.length > 80 ? `${last.slice(0, 79).trimEnd()}…` : last, messages: thread.messages,
  };
}

function conversations(search?: string): AdminConversation[] {
  const needle = search?.trim().toLowerCase();
  return [...readStore().threads]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .map((thread) => ({ thread, userName: findUser(thread.userId)?.name ?? "" }))
    .filter(({ thread, userName }) => !needle || matches(needle, thread.id, thread.title, userName) || thread.messages.some((message) => matches(needle, messageText(message))))
    .map(({ thread, userName }) => ({ id: thread.id, userName, title: thread.title, turns: thread.messages.length, updatedAt: thread.updatedAt }));
}

/* ------------------------------------------------------------------------------------
 * Webhook replay: the provider's last inbound event for a transfer, sent again. The platform
 * has already processed that event, so it records the replay and changes nothing else.
 * ---------------------------------------------------------------------------------- */

/** Operations a provider reports back to the platform (its webhooks), as opposed to calls the platform makes. */
const WEBHOOK_OPERATIONS = ["charge", "payment.received", "payout.webhook", "refund"];
export const REPLAY_OPERATION = "webhook.replay";

function replayWebhook(transferId: string): AdminTransactionDetail {
  const transfer = storedTransfer(transferId);
  const last = providerCalls(transfer.id).filter((call) => WEBHOOK_OPERATIONS.includes(call.operation)).at(-1);
  if (!last) throw new ApiError("This transfer has no provider webhook to replay yet.", 409);
  const replay: ProviderCall = {
    at: iso(now()), provider: last.provider, operation: REPLAY_OPERATION, outcome: "OK", latencyMs: 40,
    detail: `Replayed ${last.operation} from ${last.at}. Already processed, so nothing changed.`,
  };
  appendProviderCall(transfer.id, replay);
  return detailView(storedTransfer(transferId));
}

/* ------------------------------------------------------------------------------------
 * The API
 * ---------------------------------------------------------------------------------- */

export const adminMockApi: AdminApi = {
  adminLogin: (request) => adminLogin(request),
  completeAdminLogin: (request) => completeAdminLogin(request),
  getAdminSession: () => later(() => { requireAdmin(); return { ...ADMIN }; }, 150),
  adminLogout: () => later(() => { challenges.clear(); setSignedIn(false); }, 200),

  getAdminUsers: (search) => guarded(() => {
    const needle = search?.trim().toLowerCase();
    return storeUsers().filter((user) => !needle || matches(needle, user.id, user.name, user.email)).map(userView);
  }),
  getAdminTransactions: (query) => guarded(() => transactions(query)),
  getAdminTransaction: (id) => guarded(() => detailView(storedTransfer(id))),
  decideReview: (id, decision) => guarded(() => {
    decideStoredReview(id, decision);
    return detailView(storedTransfer(id));
  }, 400),

  getConversations: (search) => guarded(() => conversations(search)),
  getConversation: (id) => guarded(() => {
    const thread = findThread(id);
    if (!thread) throw new ApiError("Conversation was not found.", 404);
    return { thread: threadDetail(thread), userName: findUser(thread.userId)?.name ?? "", traces: agentTraces(id) } satisfies AdminConversationDetail;
  }),

  getOutbox: () => guarded(() => outboxMessages()),

  getProviderControls: () => guarded(() => getProviderControls()),
  setProviderControls: (controls) => guarded(() => {
    const parsed = ProviderControls.partial().safeParse(controls);
    if (!parsed.success) throw new ApiError("Those provider settings are not valid.", 422);
    return setStoredControls(parsed.data);
  }, 300),

  replayWebhook: (transferId) => guarded(() => replayWebhook(transferId), 300),
};
