/**
 * The mock backend's state for Remi Boost: one JSON blob in sessionStorage under MOCK_STORE_KEY
 * (versioned), so a reload keeps the demo going. Outside a browser (unit tests in Node) it lives
 * in memory only. Every name, number and account in it is invented sample data.
 *
 * Time: nothing here runs on a timer. A transfer's life is a schedule of timestamped events
 * written when it is confirmed (and extended by an admin review decision). Every read works out
 * what is visible now from those timestamps. Provider calls, journal lines, outbox messages,
 * notifications and AML results are scheduled the same way: stored with the time they happen,
 * shown once that time has passed. Outcomes follow the provider controls in force when the
 * schedule was written ("changes apply to the next call").
 *
 * Exported API (used by mock.ts, mock-agent.ts and the admin mock):
 *
 *   State
 *     MOCK_STORE_KEY            sessionStorage key of the blob ("remi.mock.store.v1")
 *     MOCK_CONTROLS_KEY         sessionStorage key read once when the store loads: a JSON object of
 *                               ProviderControls fields merged into the controls, then removed (tests)
 *     readStore()               the live state. Treat it as read only; change it through mutate()
 *     mutate(fn)                runs fn(state), saves the blob, returns fn's result
 *     resetMockStore()          seeds a fresh state (unit tests)
 *     nextId(prefix)            "prefix_123"
 *     now()                     Date.now(), the one clock every derivation uses
 *
 *   Users and limits
 *     storeUsers(), findUser(id), currentUser(), setCurrentUser(id), DEMO_USER_ID
 *     kycView(user, at?)        tier, status and rejection reason with a pending review resolved
 *     limitsFor(tier)           TierLimits in USD (BASIC 200 / 1,000; STANDARD 5,000 / 20,000)
 *     usageThisMonthUsd(userId, at?)   completed and in-flight transfers this calendar month (UTC)
 *     toUsd(amount, currency)   at the mock rates
 *
 *   Corridors and quotes
 *     CORRIDORS, MOCK_RATES, corridorFor(source, target, payoutType?), currentRate(source, target)
 *     priceQuote(request, rate)        the fee rule alone
 *     createQuote(request, ttlMs)      prices and stores a quote (fee rule, market moves)
 *     findQuote(id)
 *
 *   Transfers
 *     storeTransfers(userId?)          newest first
 *     findTransfer(id)
 *     transferView(transfer, at?)      the TransferDetail visible at that time
 *     transferStatus(transfer, at?)
 *     activityView(transfer, at?)      the Activity row
 *     startTransfer(input)             writes a new transfer and its whole schedule
 *     cancelTransfer(id)               AWAITING_PAYMENT only; drops the rest of the schedule
 *     decideReview(id, decision)       APPROVE continues, BLOCK refunds (UNDER_REVIEW only)
 *     appendProviderCall(transferId, call)   e.g. a replayed webhook
 *     providerCalls(transferId?), journalLines(transferId?), outboxMessages(userId?)
 *     amlResult(transferId)            { status, score, reasons } visible now
 *
 *   Provider controls
 *     DEFAULT_CONTROLS, getProviderControls(), setProviderControls(partial)
 *
 *   Notifications
 *     visibleNotifications(userId), addNotification(userId, notification)
 *
 *   Agent
 *     agentThreadsFor(userId), findThread(id), createAgentThread(userId, title?), messageText(message)
 *     appendAgentMessage(threadId, message)   adds a message, updates the title, preview and time
 *     agentTraces(threadId?), appendAgentTrace(threadId, trace)
 *
 *   Helpers
 *     stripRecipient(stored), stripMethod(stored)   the contract shapes, without the mock's own fields
 *     contactFor(recipient)                          invented phone and email for recipient notices
 *     NEXT_TIER, KYC_REJECTION, NEW_THREAD_TITLE, PROVIDERS (names of the simulated providers)
 */
import { formatMoney } from "../format";
import type { AgentTrace, AmlStatus, JournalLine, OutboxMessage, ProviderCall, ProviderControls } from "./admin";
import {
  ApiError, TRANSFER_PROGRESS, type Activity, type ActivityStatus, type AgentMessage, type AppNotification, type Corridor,
  type DemoCard, type KycStatus, type KycTier, type Money, type OnboardingStep, type PaymentMethod, type PayoutType,
  type Preferences, type Quote, type QuoteRequest, type Recipient, type TierLimits, type TimelineStep, type TransferDetail,
  type TransferIssue,
} from "./types";

/* ------------------------------------------------------------------------------------
 * Shapes
 * ---------------------------------------------------------------------------------- */

export type CardOutcome = DemoCard["outcome"];
type ProgressState = (typeof TRANSFER_PROGRESS)[number];
type IssueCode = TransferIssue["code"];

export type StoreUser = {
  id: string; name: string; email: string;
  /** E.164. Shown masked. */
  phone: string;
  country: string;
  createdAt: string;
  pin: string | null;
  pinFailures: number;
  pinLockedUntil: number | null;
  mfa: { enabled: boolean; pendingSecret: string | null; recoveryCodesRemaining: number };
  kyc: {
    tier: KycTier; status: KycStatus; rejectionReason: string | null;
    /** A submission in review resolves to `outcome` at `decidesAt` (read lazily). */
    submittedAt: number | null; decidesAt: number | null; outcome: ProviderControls["kyc"] | null;
  };
  onboarding: { step: OnboardingStep; done: boolean; required: boolean }[];
  preferences: Preferences;
};

/** A saved recipient with the details it was saved with and an invented contact for notices. */
export type StoredRecipient = Recipient & { userId: string; details: Record<string, string>; contact: { phone: string; email: string } };

/** A payment method. `outcome` is set for demo cards: their charge follows the card, not the controls. */
export type StoredPaymentMethod = PaymentMethod & { userId: string; outcome: CardOutcome | null };

export type StoredIntent = {
  id: string; userId: string; status: "OPEN" | "CONFIRMED" | "CANCELLED";
  channel: "REMI" | "CLASSIC"; threadId: string | null;
  recipient: Recipient; quoteId: string; paymentMethod: PaymentMethod; reference: string | null;
  /** The side the amount was given on, so a refresh asks for the same amount on that side. */
  edited: "source" | "target";
  transferId: string | null; createdAt: number;
};

export type TransferEvent = {
  at: number; status: ActivityStatus; issue?: IssueCode; refund?: "PENDING" | "COMPLETED";
  /** The timeline step that did not happen, on FAILED and REFUNDED. */
  failedStep?: ProgressState;
};

export type StoredTransfer = {
  id: string; userId: string; intentId: string | null; threadId: string | null; channel: "REMI" | "CLASSIC";
  createdAt: number;
  recipient: Recipient; recipientContact: StoredRecipient["contact"];
  paymentMethod: PaymentMethod;
  sourceAmount: Money; targetAmount: Money; fee: Quote["fee"]; rate: number; charge: Money; reference: string | null;
  /** The reference to quote on a bank transfer pay-in, like "RB-4F2K9". */
  bankReference: string;
  receiptNumber: string;
  events: TransferEvent[];
  aml: { at: number; status: AmlStatus; score: number; reasons: string[] }[];
};

type StoredCall = ProviderCall & { userId: string | null; transferId: string | null };
type StoredJournalLine = JournalLine & { transferId: string };
type StoredOutbox = OutboxMessage & { userId: string };
type StoredNotification = AppNotification & { userId: string };
export type StoredThread = { id: string; userId: string; title: string; createdAt: string; updatedAt: string; messages: AgentMessage[] };
type StoredTrace = AgentTrace & { threadId: string };

export type StoreState = {
  version: 1;
  seq: number;
  receiptSeq: number;
  currentUserId: string;
  controls: ProviderControls;
  users: StoreUser[];
  recipients: StoredRecipient[];
  paymentMethods: StoredPaymentMethod[];
  quotes: Quote[];
  market: { moves: Record<string, number>; counted: string[] };
  intents: StoredIntent[];
  transfers: StoredTransfer[];
  calls: StoredCall[];
  journal: StoredJournalLine[];
  outbox: StoredOutbox[];
  notifications: StoredNotification[];
  threads: StoredThread[];
  traces: StoredTrace[];
};

/* ------------------------------------------------------------------------------------
 * Persistence
 * ---------------------------------------------------------------------------------- */

export const MOCK_STORE_KEY = "remi.mock.store.v1";
export const MOCK_CONTROLS_KEY = "remi.mock.controls";

const hasBrowser = () => typeof window !== "undefined";
let cached: StoreState | null = null;

export const now = () => Date.now();

function loadFromStorage(): StoreState | null {
  if (!hasBrowser()) return null;
  try {
    const raw = window.sessionStorage.getItem(MOCK_STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreState;
    return parsed && parsed.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

function save(state: StoreState) {
  if (!hasBrowser()) return;
  try { window.sessionStorage.setItem(MOCK_STORE_KEY, JSON.stringify(state)); } catch { /* storage full or blocked: memory only */ }
}

/** One-off control overrides for tests, set before the app loads. */
function applyControlOverrides(state: StoreState): boolean {
  if (!hasBrowser()) return false;
  try {
    const raw = window.sessionStorage.getItem(MOCK_CONTROLS_KEY);
    if (!raw) return false;
    window.sessionStorage.removeItem(MOCK_CONTROLS_KEY);
    state.controls = { ...state.controls, ...(JSON.parse(raw) as Partial<ProviderControls>) };
    return true;
  } catch {
    return false;
  }
}

export function readStore(): StoreState {
  if (!cached) {
    const loaded = loadFromStorage();
    cached = loaded ?? seedState();
    if (applyControlOverrides(cached) || !loaded) save(cached);
  }
  return cached;
}

export function mutate<T>(fn: (state: StoreState) => T): T {
  const state = readStore();
  const result = fn(state);
  save(state);
  return result;
}

export function resetMockStore() {
  cached = seedState();
  save(cached);
}

export function nextId(prefix: string): string {
  return mutate((state) => `${prefix}_${++state.seq}`);
}

/* ------------------------------------------------------------------------------------
 * Money helpers, corridors, quotes
 * ---------------------------------------------------------------------------------- */

const round2 = (value: number) => Math.round(value * 100) / 100;
const iso = (ms: number) => new Date(ms).toISOString();
const visible = (at: string, time: number) => Date.parse(at) <= time;

/**
 * GBP to USD is in the list because the PRD's own demo script pays "Michael in the US".
 * Pending client confirmation that it is a launch corridor.
 */
export const CORRIDORS: Corridor[] = [
  { sourceCurrency: "GBP", targetCurrency: "NGN", payoutTypes: ["BANK"], demo: true },
  { sourceCurrency: "USD", targetCurrency: "NGN", payoutTypes: ["BANK"], demo: true },
  { sourceCurrency: "GBP", targetCurrency: "GHS", payoutTypes: ["BANK", "MOBILE_MONEY"], demo: false },
  { sourceCurrency: "GBP", targetCurrency: "USD", payoutTypes: ["BANK"], demo: false },
];

/** Sample rates per corridor. Not real market rates. */
export const MOCK_RATES: Record<string, number> = { "GBP-NGN": 2000, "USD-NGN": 1575, "GBP-GHS": 19.4, "GBP-USD": 1.27 };
/** USD per unit of each currency, at the same sample rates. */
const USD_PER_UNIT: Record<string, number> = { USD: 1, GBP: 1.27, NGN: 1 / 1575, GHS: 1.27 / 19.4 };

export function toUsd(amount: number, currency: string): number {
  return round2(amount * (USD_PER_UNIT[currency] ?? 0));
}

export function corridorFor(source: string, target: string, payoutType?: PayoutType): Corridor | undefined {
  return CORRIDORS.find((corridor) => corridor.sourceCurrency === source && corridor.targetCurrency === target
    && (!payoutType || corridor.payoutTypes.includes(payoutType)));
}

const FEE_RATE = 0.0045;
const fixedFee = (source: string) => (source === "USD" ? 0.4 : 0.3);
/** Each quote for a pair that has expired moves that pair's next rate down by 0.1%. */
const MARKET_STEP = 0.999;

function marketFactor(state: StoreState, source: string, target: string, time: number): number {
  const pair = `${source}-${target}`;
  const counted = new Set(state.market.counted);
  for (const quote of state.quotes) {
    if (quote.sourceCurrency !== source || quote.targetCurrency !== target) continue;
    if (counted.has(quote.id) || Date.parse(quote.expiresAt) > time) continue;
    counted.add(quote.id);
    state.market.moves[pair] = (state.market.moves[pair] ?? 0) + 1;
  }
  state.market.counted = [...counted];
  return MARKET_STEP ** (state.market.moves[pair] ?? 0);
}

/** The indicative rate for a corridor now, without counting expiries. */
export function currentRate(source: string, target: string): number {
  const state = readStore();
  return (MOCK_RATES[`${source}-${target}`] ?? 0) * MARKET_STEP ** (state.market.moves[`${source}-${target}`] ?? 0);
}

/**
 * The fee rule: 0.45% of the amount sent plus a fixed 0.30 (0.40 from USD), taken from the
 * amount sent. Works backwards from a target amount when that is the side given.
 */
export function priceQuote(request: QuoteRequest, rate: number) {
  const fixed = fixedFee(request.sourceCurrency);
  let sourceAmount: number;
  let targetAmount: number;
  if (request.targetAmount != null) {
    targetAmount = request.targetAmount;
    sourceAmount = round2((targetAmount / rate + fixed) / (1 - FEE_RATE));
  } else {
    sourceAmount = request.sourceAmount ?? 0;
    targetAmount = 0;
  }
  const variable = round2(sourceAmount * FEE_RATE);
  const total = round2(variable + fixed);
  if (request.targetAmount == null) targetAmount = round2(Math.max(0, sourceAmount - total) * rate);
  if (sourceAmount <= total) throw new ApiError("That amount is too small to send.", 422);
  return { sourceAmount, targetAmount, fee: { total, items: [{ label: "Variable fee", amount: variable }, { label: "Fixed fee", amount: round2(fixed) }] } };
}

const MAX_QUOTES = 500;

/** Prices and stores a quote that lasts `ttlMs`. Pairs that are not corridors are refused with 422. */
export function createQuote(request: QuoteRequest, ttlMs: number): Quote {
  if (!corridorFor(request.sourceCurrency, request.targetCurrency)) {
    throw new ApiError(`Remi does not send from ${request.sourceCurrency} to ${request.targetCurrency}.`, 422);
  }
  return mutate((state) => {
    const time = now();
    const rate = (MOCK_RATES[`${request.sourceCurrency}-${request.targetCurrency}`] ?? 0) * marketFactor(state, request.sourceCurrency, request.targetCurrency, time);
    const priced = priceQuote(request, rate);
    const quote: Quote = {
      id: `quo_${++state.seq}`,
      sourceCurrency: request.sourceCurrency,
      targetCurrency: request.targetCurrency,
      ...priced,
      rate,
      deliveryEstimate: ARRIVAL,
      expiresAt: iso(time + ttlMs),
    };
    state.quotes.push(quote);
    if (state.quotes.length > MAX_QUOTES) {
      state.quotes.splice(0, state.quotes.length - MAX_QUOTES);
      const kept = new Set(state.quotes.map((item) => item.id));
      state.market.counted = state.market.counted.filter((id) => kept.has(id));
    }
    return quote;
  });
}

export function findQuote(id: string): Quote | undefined {
  return readStore().quotes.find((quote) => quote.id === id);
}

/* ------------------------------------------------------------------------------------
 * Users, KYC and limits
 * ---------------------------------------------------------------------------------- */

export const DEMO_USER_ID = "usr_1";

export const storeUsers = () => readStore().users;
export const findUser = (id: string) => readStore().users.find((user) => user.id === id);
export function currentUser(): StoreUser {
  const state = readStore();
  return state.users.find((user) => user.id === state.currentUserId) ?? state.users[0]!;
}
export const setCurrentUser = (id: string) => mutate((state) => { state.currentUserId = id; });

const LIMITS: Record<KycTier, TierLimits> = {
  NONE: { perTransfer: { amount: 0, currency: "USD" }, monthly: { amount: 0, currency: "USD" } },
  BASIC: { perTransfer: { amount: 200, currency: "USD" }, monthly: { amount: 1000, currency: "USD" } },
  STANDARD: { perTransfer: { amount: 5000, currency: "USD" }, monthly: { amount: 20000, currency: "USD" } },
};
export const limitsFor = (tier: KycTier): TierLimits => LIMITS[tier];
export const NEXT_TIER: Record<KycTier, KycTier | null> = { NONE: "BASIC", BASIC: "STANDARD", STANDARD: null };

export const KYC_REJECTION = "We could not match the photo to your document. Try again with a clear photo of the whole document.";

/** The user's KYC with a pending review resolved if its time has come. */
export function kycView(user: StoreUser, at = now()): { tier: KycTier; status: KycStatus; rejectionReason: string | null } {
  const { kyc } = user;
  if (kyc.status === "IN_REVIEW" && kyc.decidesAt !== null && at >= kyc.decidesAt) {
    if (kyc.outcome === "APPROVE") return { tier: "STANDARD", status: "APPROVED", rejectionReason: null };
    if (kyc.outcome === "REJECT") return { tier: kyc.tier, status: "REJECTED", rejectionReason: KYC_REJECTION };
  }
  return { tier: kyc.tier, status: kyc.status, rejectionReason: kyc.rejectionReason };
}

const ENDED: ActivityStatus[] = ["FAILED", "REFUNDED", "CANCELLED"];
const TERMINAL: ActivityStatus[] = ["COMPLETED", "FAILED", "REFUNDED", "CANCELLED"];

/** Completed and in-flight transfers created this calendar month (UTC), in USD. */
export function usageThisMonthUsd(userId: string, at = now()): number {
  const month = new Date(at).toISOString().slice(0, 7);
  return round2(readStore().transfers
    .filter((transfer) => transfer.userId === userId && iso(transfer.createdAt).slice(0, 7) === month && !ENDED.includes(transferStatus(transfer, at)))
    .reduce((sum, transfer) => sum + toUsd(transfer.charge.amount, transfer.charge.currency), 0));
}

/* ------------------------------------------------------------------------------------
 * Transfers: the state machine as a schedule
 * ---------------------------------------------------------------------------------- */

const ARRIVAL = "Within 5 minutes";

const ISSUES: Record<IssueCode, { message: string; nextStep: string | null }> = {
  CARD_DECLINED: { message: "Your card was declined, so nothing was charged.", nextStep: "Try another card, or pay by bank transfer." },
  PAYIN_TIMEOUT: { message: "Your payment did not go through in time, so nothing was charged.", nextStep: "Try again, or pay by bank transfer." },
  LIMIT_REACHED: { message: "This transfer is over your limit.", nextStep: "Verify your identity to send more." },
  AML_REVIEW: { message: "We are checking this transfer before it goes ahead.", nextStep: "You do not need to do anything. We will tell you when it moves on." },
  AML_BLOCKED: { message: "We could not go ahead with this transfer, so we are refunding your payment.", nextStep: "If you have questions, contact Remi support." },
  PAYOUT_FAILED: { message: "The recipient's bank could not accept this payment, so we are refunding your payment.", nextStep: "Check the recipient's details, then send again." },
  PROVIDER_TIMEOUT: { message: "Our payout partner did not confirm this payment in time, so we are refunding your payment.", nextStep: "Try sending again later." },
  QUOTE_EXPIRED: { message: "The quote for this transfer ran out before it was paid.", nextStep: "Get a new quote and send again." },
};

const PROVIDER = {
  card: "Card acquirer (simulated)",
  bank: "Bank collections (simulated)",
  aml: "AML screening (simulated)",
  fx: "FX provider (simulated)",
  settlement: "USDC settlement (simulated)",
  payout: "Payout partner (simulated)",
  notify: "Notifications (simulated)",
  kyc: "KYC provider (simulated)",
};

const ACCOUNT = {
  cardClearing: "Clearing: card payments",
  bankClearing: "Clearing: bank transfers in",
  customerTransit: "Transit: customer payments",
  fees: "Revenue: transfer fees",
  fx: "FX: conversion",
  payoutTransit: "Transit: payout",
  prefunding: "Clearing: payout partner prefunding",
  usdc: "Settlement: USDC (simulated)",
};

export const storeTransfers = (userId?: string) =>
  readStore().transfers.filter((transfer) => !userId || transfer.userId === userId).sort((a, b) => b.createdAt - a.createdAt);
export const findTransfer = (id: string) => readStore().transfers.find((transfer) => transfer.id === id);

function visibleEvents(transfer: StoredTransfer, at: number): TransferEvent[] {
  const shown = transfer.events.filter((event) => event.at <= at);
  return shown.length ? shown : transfer.events.slice(0, 1);
}

export function transferStatus(transfer: StoredTransfer, at = now()): ActivityStatus {
  return visibleEvents(transfer, at).at(-1)!.status;
}

function timeline(events: TransferEvent[]): TimelineStep[] {
  const current = events.at(-1)!;
  const reached = (state: ProgressState) => events.find((event) => event.status === state)?.at ?? null;
  const at = (ms: number | null) => (ms === null ? null : iso(ms));
  const failedAt = events.find((event) => event.failedStep)?.at ?? current.at;
  return TRANSFER_PROGRESS.map((state, index): TimelineStep => {
    if (current.status === "COMPLETED") return { state, status: "DONE", at: at(reached(state)) };
    if (current.failedStep) {
      const failed = TRANSFER_PROGRESS.indexOf(current.failedStep);
      if (index < failed) return { state, status: "DONE", at: at(reached(state)) };
      if (index === failed) return { state, status: "FAILED", at: at(failedAt) };
      return { state, status: "UPCOMING", at: null };
    }
    const progress = (TRANSFER_PROGRESS as readonly string[]).indexOf(current.status);
    if (progress >= 0) {
      if (index < progress) return { state, status: "DONE", at: at(reached(state)) };
      if (index === progress) return { state, status: "CURRENT", at: at(reached(state)) };
      return { state, status: "UPCOMING", at: null };
    }
    if (current.status === "UNDER_REVIEW") return index === 0 ? { state, status: "DONE", at: at(reached(state)) } : { state, status: "UPCOMING", at: null };
    if (current.status === "CREATED" || current.status === "AWAITING_PAYMENT") return { state, status: index === 0 ? "CURRENT" : "UPCOMING", at: null };
    return { state, status: "UPCOMING", at: null };
  });
}

const IN_FLIGHT: ActivityStatus[] = ["CREATED", "AWAITING_PAYMENT", "PAID_IN", "CONVERTING", "SETTLING", "PAYING_OUT"];

export function transferView(transfer: StoredTransfer, at = now()): TransferDetail {
  const events = visibleEvents(transfer, at);
  const current = events.at(-1)!;
  const status = current.status;
  const recipientSaved = readStore().recipients.some((recipient) => recipient.id === transfer.recipient.id);
  return {
    id: transfer.id,
    status,
    channel: transfer.channel,
    createdAt: iso(transfer.createdAt),
    updatedAt: iso(current.at),
    recipient: transfer.recipient,
    sourceAmount: transfer.sourceAmount,
    targetAmount: transfer.targetAmount,
    fee: transfer.fee,
    rate: transfer.rate,
    charge: transfer.charge,
    paymentMethod: transfer.paymentMethod,
    reference: transfer.reference,
    timeline: timeline(events),
    bankTransfer: status === "AWAITING_PAYMENT" && transfer.paymentMethod.type === "BANK_TRANSFER"
      ? { payee: "Remi Boost (Simulated)", sortCode: "00-99-42", accountNumber: "40418822", reference: transfer.bankReference, amount: transfer.charge }
      : null,
    issue: current.issue ? { code: current.issue, ...ISSUES[current.issue] } : null,
    refund: current.refund ? { status: current.refund, amount: transfer.charge, destination: transfer.paymentMethod.label } : null,
    estimatedArrival: status === "AWAITING_PAYMENT" ? `${ARRIVAL} of your payment arriving` : IN_FLIGHT.includes(status) ? ARRIVAL : null,
    trackingUrl: `/transactions/${transfer.id}`,
    canCancel: status === "AWAITING_PAYMENT",
    canRepeat: TERMINAL.includes(status) && recipientSaved,
  };
}

export function activityView(transfer: StoredTransfer, at = now()): Activity {
  return {
    id: transfer.id,
    type: "TRANSFER",
    channel: transfer.channel,
    direction: "OUT",
    title: transfer.recipient.name,
    status: transferStatus(transfer, at),
    primaryAmount: transfer.sourceAmount,
    secondaryAmount: transfer.targetAmount,
    reference: transfer.reference,
    createdAt: iso(transfer.createdAt),
  };
}

/** Writes the scheduled records of one transfer as its schedule is built. */
class Schedule {
  constructor(readonly state: StoreState, readonly t: StoredTransfer, readonly s: number) {}

  event(at: number, status: ActivityStatus, extra: Omit<TransferEvent, "at" | "status"> = {}) {
    this.t.events.push({ at, status, ...extra });
  }

  call(at: number, provider: string, operation: string, outcome: ProviderCall["outcome"], detail: string, latencyMs = 180) {
    this.state.calls.push({ at: iso(at), provider, operation, outcome, latencyMs, detail, userId: this.t.userId, transferId: this.t.id });
  }

  entry(at: number, memo: string, lines: Array<[account: string, debit: number, credit: number, currency: string]>) {
    const entryId = `je_${++this.state.seq}`;
    for (const [account, debit, credit, currency] of lines) {
      this.state.journal.push({ entryId, at: iso(at), account, debit: round2(debit), credit: round2(credit), currency, memo, transferId: this.t.id });
    }
  }

  notify(at: number, title: string, body: string) {
    this.state.notifications.push({
      id: `ntf_${++this.state.seq}`, kind: "TRANSFER", title, body, createdAt: iso(at), read: false,
      href: `/transactions/${this.t.id}`, userId: this.t.userId,
    });
  }

  outbox(at: number, channel: OutboxMessage["channel"], to: string, subject: string | null, body: string) {
    this.state.outbox.push({ id: `out_${++this.state.seq}`, channel, to, subject, body, transferId: this.t.id, createdAt: iso(at), userId: this.t.userId });
  }

  aml(at: number, status: AmlStatus, score: number, reasons: string[]) {
    this.t.aml.push({ at, status, score, reasons });
  }
}

const money = (value: Money) => formatMoney(value);

function payIn(schedule: Schedule, at: number) {
  const { t } = schedule;
  const card = t.paymentMethod.type === "CARD";
  const clearing = card ? ACCOUNT.cardClearing : ACCOUNT.bankClearing;
  schedule.event(at, "PAID_IN");
  schedule.entry(at, card ? `Pay-in by card, ${t.paymentMethod.label}` : "Pay-in by bank transfer", [
    [clearing, t.charge.amount, 0, t.charge.currency],
    [ACCOUNT.customerTransit, 0, t.charge.amount, t.charge.currency],
  ]);
}

/** AML screening a step after pay-in, then conversion onwards, a refund or a review. */
function afterPayIn(schedule: Schedule, paidAt: number, controls: ProviderControls) {
  const screenAt = paidAt + schedule.s;
  if (controls.aml === "APPROVE") {
    schedule.aml(screenAt, "APPROVED", 12, []);
    schedule.call(screenAt, PROVIDER.aml, "screen", "OK", "No matches.");
    convertAndPay(schedule, screenAt, controls);
  } else if (controls.aml === "REVIEW") {
    schedule.aml(screenAt, "REVIEW", 64, ["Amount is higher than this sender usually sends (simulated)."]);
    schedule.call(screenAt, PROVIDER.aml, "screen", "REVIEW", "Held for a manual review.");
    schedule.event(screenAt, "UNDER_REVIEW", { issue: "AML_REVIEW" });
    schedule.notify(screenAt, "We are checking your transfer", `Your transfer to ${schedule.t.recipient.name} is being checked before it goes ahead.`);
  } else {
    schedule.aml(screenAt, "BLOCKED", 91, ["Recipient matched a screening list (simulated)."]);
    schedule.call(screenAt, PROVIDER.aml, "screen", "BLOCKED", "Blocked by screening.");
    refund(schedule, screenAt, "AML_BLOCKED", "CONVERTING");
  }
}

function convertAndPay(schedule: Schedule, at: number, controls: ProviderControls) {
  const { t, s } = schedule;
  const net = round2(t.sourceAmount.amount - t.fee.total);
  schedule.event(at, "CONVERTING");
  schedule.call(at, PROVIDER.fx, "convert", "OK", `${money({ amount: net, currency: t.sourceAmount.currency })} to ${money(t.targetAmount)} at ${t.rate}.`, 220);
  schedule.entry(at, "Transfer fee", [
    [ACCOUNT.customerTransit, t.fee.total, 0, t.sourceAmount.currency],
    [ACCOUNT.fees, 0, t.fee.total, t.sourceAmount.currency],
  ]);
  schedule.entry(at, `Conversion ${t.sourceAmount.currency} to ${t.targetAmount.currency}`, [
    [ACCOUNT.customerTransit, net, 0, t.sourceAmount.currency],
    [ACCOUNT.fx, 0, net, t.sourceAmount.currency],
    [ACCOUNT.fx, t.targetAmount.amount, 0, t.targetAmount.currency],
    [ACCOUNT.payoutTransit, 0, t.targetAmount.amount, t.targetAmount.currency],
  ]);
  const settleAt = at + s;
  schedule.event(settleAt, "SETTLING");
  schedule.call(settleAt, PROVIDER.settlement, "settle", "OK", "Settled to the payout partner in USDC (simulated).", 640);
  schedule.entry(settleAt, "Settlement in USDC (simulated)", [
    [ACCOUNT.prefunding, t.targetAmount.amount, 0, t.targetAmount.currency],
    [ACCOUNT.usdc, 0, t.targetAmount.amount, t.targetAmount.currency],
  ]);
  const payoutAt = settleAt + s;
  schedule.event(payoutAt, "PAYING_OUT");
  schedule.call(payoutAt, PROVIDER.payout, "payout.submit", "OK", `Sent to ${t.recipient.bankName} ending ${t.recipient.accountEnding}.`);
  const doneAt = payoutAt + s;
  if (controls.payout === "SUCCESS") {
    schedule.event(doneAt, "COMPLETED");
    schedule.call(doneAt, PROVIDER.payout, "payout.webhook", "OK", "Paid out.");
    schedule.entry(doneAt, `Payout to ${t.recipient.name}`, [
      [ACCOUNT.payoutTransit, t.targetAmount.amount, 0, t.targetAmount.currency],
      [ACCOUNT.prefunding, 0, t.targetAmount.amount, t.targetAmount.currency],
    ]);
    completed(schedule, doneAt);
  } else if (controls.payout === "FAIL") {
    schedule.call(doneAt, PROVIDER.payout, "payout.webhook", "FAILED", "The receiving bank rejected the payment.");
    refund(schedule, doneAt, "PAYOUT_FAILED", "PAYING_OUT");
  } else {
    schedule.call(doneAt, PROVIDER.payout, "payout.webhook", "TIMEOUT", "No answer from the payout partner in time.", 30_000);
    refund(schedule, doneAt, "PROVIDER_TIMEOUT", "PAYING_OUT");
  }
}

function completed(schedule: Schedule, at: number) {
  const { t } = schedule;
  const user = findUserIn(schedule, t.userId);
  schedule.notify(at, "Transfer complete", `${t.recipient.name} has been paid ${money(t.targetAmount)}.`);
  if (user?.preferences.emailReceipts !== false) {
    schedule.outbox(at, "EMAIL", user?.email ?? "sender@example.com", `Your receipt ${t.receiptNumber}`,
      `You sent ${money(t.sourceAmount)} to ${t.recipient.name}. They received ${money(t.targetAmount)}. Charged to ${t.paymentMethod.label}: ${money(t.charge)}.`);
    schedule.call(at, PROVIDER.notify, "email.receipt", "OK", "Receipt sent to the sender.", 90);
  }
  const notice = user?.preferences.recipientNotice ?? "SMS";
  const text = `${user?.name ?? "Someone"} sent you ${money(t.targetAmount)} with Remi. It has been paid to your account ending ${t.recipient.accountEnding}.`;
  if (notice !== "EMAIL") {
    schedule.outbox(at, "SMS", t.recipientContact.phone, null, text);
    schedule.call(at, PROVIDER.notify, "sms.recipient", "OK", "Notice sent to the recipient.", 120);
  }
  if (notice !== "SMS") {
    schedule.outbox(at, "EMAIL", t.recipientContact.email, "You have been sent money", text);
    schedule.call(at, PROVIDER.notify, "email.recipient", "OK", "Notice sent to the recipient.", 90);
  }
}

/** REFUNDED with the refund pending, then a step later completed back to the payment method. */
function refund(schedule: Schedule, at: number, issue: IssueCode, failedStep: ProgressState) {
  const { t, s } = schedule;
  schedule.event(at, "REFUNDED", { issue, refund: "PENDING", failedStep });
  const doneAt = at + s;
  schedule.event(doneAt, "REFUNDED", { issue, refund: "COMPLETED", failedStep });
  // Reverse every entry posted so far, newest first: the last reversal returns the pay-in.
  const posted = [...new Set(schedule.state.journal.filter((line) => line.transferId === t.id && Date.parse(line.at) <= at).map((line) => line.entryId))].reverse();
  for (const entryId of posted) {
    const lines = schedule.state.journal.filter((line) => line.entryId === entryId);
    schedule.entry(doneAt, `Refund: ${lines[0]!.memo}`, lines.map((line) => [line.account, line.credit, line.debit, line.currency]));
  }
  schedule.call(doneAt, t.paymentMethod.type === "CARD" ? PROVIDER.card : PROVIDER.bank, "refund", "OK", `Refunded ${money(t.charge)} to ${t.paymentMethod.label}.`);
  schedule.notify(at, "Your payment is being refunded", `Your transfer to ${t.recipient.name} did not go through. We are refunding ${money(t.charge)}.`);
  schedule.notify(doneAt, "Refund complete", `${money(t.charge)} has been refunded to ${t.paymentMethod.label}.`);
}

function findUserIn(schedule: Schedule, id: string) {
  return schedule.state.users.find((user) => user.id === id);
}

/** Pay-in per the method and the controls (or the demo card's own outcome), then the rest. */
function buildSchedule(state: StoreState, transfer: StoredTransfer, start: number, controls: ProviderControls, cardOutcome: CardOutcome | null) {
  const step = Math.round(controls.stepSeconds * 1000);
  const schedule = new Schedule(state, transfer, step);
  schedule.event(start, "CREATED");
  if (transfer.paymentMethod.type === "BANK_TRANSFER") {
    schedule.event(start, "AWAITING_PAYMENT");
    if (controls.bankTransfer === "NEVER") return;
    const paidAt = start + (controls.bankTransfer === "CONFIRM" ? 2 : 6) * step;
    schedule.call(paidAt, PROVIDER.bank, "payment.received", "OK", `Received ${money(transfer.charge)} with reference ${transfer.bankReference}.`);
    payIn(schedule, paidAt);
    afterPayIn(schedule, paidAt, controls);
    return;
  }
  const outcome = cardOutcome ?? controls.cardCharge;
  if (outcome === "DECLINE") {
    schedule.call(start + step, PROVIDER.card, "charge", "DECLINED", "Declined by the card issuer.");
    schedule.event(start + step, "FAILED", { issue: "CARD_DECLINED", failedStep: "PAID_IN" });
    schedule.notify(start + step, "Your card was declined", `Your transfer to ${transfer.recipient.name} did not go through. Nothing was charged.`);
    return;
  }
  if (outcome === "TIMEOUT") {
    schedule.call(start + 3 * step, PROVIDER.card, "charge", "TIMEOUT", "No answer from the card issuer in time.", 30_000);
    schedule.event(start + 3 * step, "FAILED", { issue: "PAYIN_TIMEOUT", failedStep: "PAID_IN" });
    schedule.notify(start + 3 * step, "Your payment did not go through", `Your transfer to ${transfer.recipient.name} did not go through. Nothing was charged.`);
    return;
  }
  const paidAt = start + (outcome === "DELAYED" ? 4 : 1) * step;
  schedule.call(paidAt, PROVIDER.card, "charge", "OK", outcome === "DELAYED" ? `Charged ${money(transfer.charge)} after a delay.` : `Charged ${money(transfer.charge)}.`, outcome === "DELAYED" ? 8000 : 420);
  payIn(schedule, paidAt);
  afterPayIn(schedule, paidAt, controls);
}

/** A short reference for bank transfer pay-ins, worked out from the transfer id. */
function bankReference(id: string): string {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return `RB-${hash.toString(36).toUpperCase().padStart(5, "0").slice(-5)}`;
}

export type StartTransferInput = {
  userId: string; intentId: string | null; threadId: string | null; channel: "REMI" | "CLASSIC";
  recipient: Recipient; paymentMethod: PaymentMethod; quote: Quote; reference: string | null;
  /** Defaults to now. Seeds start in the past. */
  start?: number;
  /** Defaults to the controls in force. */
  controls?: Partial<ProviderControls>;
};

/** Creates a transfer and writes its whole schedule. */
export function startTransfer(input: StartTransferInput): StoredTransfer {
  return mutate((state) => writeTransfer(state, input));
}

function writeTransfer(state: StoreState, input: StartTransferInput, id = `trf_${++state.seq}`): StoredTransfer {
  const start = input.start ?? now();
  const controls = { ...state.controls, ...input.controls };
  const saved = state.recipients.find((recipient) => recipient.id === input.recipient.id);
  const method = state.paymentMethods.find((item) => item.id === input.paymentMethod.id);
  const year = new Date(start).getUTCFullYear();
  const transfer: StoredTransfer = {
    id, userId: input.userId, intentId: input.intentId, threadId: input.threadId, channel: input.channel, createdAt: start,
    recipient: input.recipient,
    recipientContact: saved?.contact ?? contactFor(input.recipient),
    paymentMethod: input.paymentMethod,
    sourceAmount: { amount: input.quote.sourceAmount, currency: input.quote.sourceCurrency },
    targetAmount: { amount: input.quote.targetAmount, currency: input.quote.targetCurrency },
    fee: input.quote.fee, rate: input.quote.rate,
    charge: { amount: input.quote.sourceAmount, currency: input.quote.sourceCurrency },
    reference: input.reference,
    bankReference: bankReference(id),
    receiptNumber: `RB-${year}-${String(++state.receiptSeq).padStart(6, "0")}`,
    events: [], aml: [],
  };
  state.transfers.push(transfer);
  buildSchedule(state, transfer, start, controls, method?.outcome ?? null);
  return transfer;
}

/** Cancels a transfer waiting for a bank transfer pay-in. Everything scheduled after now is dropped. */
export function cancelTransfer(id: string): StoredTransfer {
  return mutate((state) => {
    const transfer = state.transfers.find((item) => item.id === id);
    if (!transfer) throw new ApiError("Transfer was not found.", 404);
    const time = now();
    if (transferStatus(transfer, time) !== "AWAITING_PAYMENT") throw new ApiError("This transfer can no longer be cancelled.", 409);
    dropFuture(state, transfer, time);
    transfer.events.push({ at: time, status: "CANCELLED" });
    return transfer;
  });
}

function dropFuture(state: StoreState, transfer: StoredTransfer, time: number) {
  transfer.events = transfer.events.filter((event) => event.at <= time);
  transfer.aml = transfer.aml.filter((result) => result.at <= time);
  const past = (at: string) => Date.parse(at) <= time;
  state.calls = state.calls.filter((call) => call.transferId !== transfer.id || past(call.at));
  state.journal = state.journal.filter((line) => line.transferId !== transfer.id || past(line.at));
  state.outbox = state.outbox.filter((message) => message.transferId !== transfer.id || past(message.createdAt));
  state.notifications = state.notifications.filter((item) => item.href !== `/transactions/${transfer.id}` || past(item.createdAt));
}

/**
 * A manual decision on a transfer under AML review. APPROVE converts and pays out from now, with
 * the payout outcome from the controls in force; BLOCK refunds from now. 409 if not under review.
 */
export function decideReview(id: string, decision: "APPROVE" | "BLOCK"): StoredTransfer {
  return mutate((state) => {
    const transfer = state.transfers.find((item) => item.id === id);
    if (!transfer) throw new ApiError("Transfer was not found.", 404);
    const time = now();
    if (transferStatus(transfer, time) !== "UNDER_REVIEW") throw new ApiError("This transfer is not under review.", 409);
    const schedule = new Schedule(state, transfer, Math.round(state.controls.stepSeconds * 1000));
    if (decision === "APPROVE") {
      schedule.aml(time, "APPROVED", 64, ["Approved after a manual review."]);
      convertAndPay(schedule, time, state.controls);
    } else {
      schedule.aml(time, "BLOCKED", 64, ["Blocked after a manual review."]);
      refund(schedule, time, "AML_BLOCKED", "CONVERTING");
    }
    return transfer;
  });
}

export function appendProviderCall(transferId: string, call: ProviderCall) {
  mutate((state) => {
    const transfer = state.transfers.find((item) => item.id === transferId);
    state.calls.push({ ...call, userId: transfer?.userId ?? null, transferId });
  });
}

const byTime = <T,>(at: (item: T) => string) => (a: T, b: T) => Date.parse(at(a)) - Date.parse(at(b));

/** Provider calls made so far, oldest first. KYC calls have no transfer. */
export function providerCalls(transferId?: string, at = now()): ProviderCall[] {
  return readStore().calls.filter((call) => (!transferId || call.transferId === transferId) && visible(call.at, at))
    .sort(byTime((call) => call.at))
    .map(({ at: time, provider, operation, outcome, latencyMs, detail }) => ({ at: time, provider, operation, outcome, latencyMs, detail }));
}

/** Journal lines posted so far, oldest first. Each entry's debits equal its credits per currency. */
export function journalLines(transferId?: string, at = now()): JournalLine[] {
  return readStore().journal.filter((line) => (!transferId || line.transferId === transferId) && visible(line.at, at))
    .map(({ entryId, at: time, account, debit, credit, currency, memo }) => ({ entryId, at: time, account, debit, credit, currency, memo }));
}

/** Emails and texts sent so far, newest first. */
export function outboxMessages(userId?: string, at = now()): OutboxMessage[] {
  return readStore().outbox.filter((message) => (!userId || message.userId === userId) && visible(message.createdAt, at))
    .sort(byTime((message: StoredOutbox) => message.createdAt)).reverse()
    .map(({ id, channel, to, subject, body, transferId, createdAt }) => ({ id, channel, to, subject, body, transferId, createdAt }));
}

export function amlResult(transferId: string, at = now()): { status: AmlStatus; score: number; reasons: string[] } {
  const transfer = findTransfer(transferId);
  const latest = transfer?.aml.filter((result) => result.at <= at).at(-1);
  return latest ? { status: latest.status, score: latest.score, reasons: latest.reasons } : { status: "NOT_SCREENED", score: 0, reasons: [] };
}

/* ------------------------------------------------------------------------------------
 * Provider controls
 * ---------------------------------------------------------------------------------- */

export const DEFAULT_CONTROLS: ProviderControls = {
  cardCharge: "SUCCESS", bankTransfer: "CONFIRM", kyc: "APPROVE", kycDelaySeconds: 6,
  aml: "APPROVE", payout: "SUCCESS", stepSeconds: 2, agentAvailable: true,
};

export const getProviderControls = (): ProviderControls => ({ ...readStore().controls });
export function setProviderControls(controls: Partial<ProviderControls>): ProviderControls {
  return mutate((state) => { state.controls = { ...state.controls, ...controls }; return { ...state.controls }; });
}

/* ------------------------------------------------------------------------------------
 * Notifications
 * ---------------------------------------------------------------------------------- */

export function visibleNotifications(userId: string, at = now()): AppNotification[] {
  return readStore().notifications.filter((item) => item.userId === userId && visible(item.createdAt, at))
    .sort(byTime((item: StoredNotification) => item.createdAt)).reverse()
    .map(({ id, kind, title, body, createdAt, read, href }) => ({ id, kind, title, body, createdAt, read, href }));
}

export function addNotification(userId: string, notification: Omit<AppNotification, "id" | "read" | "createdAt"> & { createdAt?: string }) {
  mutate((state) => {
    state.notifications.push({ id: `ntf_${++state.seq}`, read: false, createdAt: iso(now()), ...notification, userId });
  });
}

/* ------------------------------------------------------------------------------------
 * Agent threads and traces
 * ---------------------------------------------------------------------------------- */

export const agentThreadsFor = (userId: string) =>
  readStore().threads.filter((thread) => thread.userId === userId).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
export const findThread = (id: string) => readStore().threads.find((thread) => thread.id === id);

export const NEW_THREAD_TITLE = "New conversation";

export function createAgentThread(userId: string, title = NEW_THREAD_TITLE): StoredThread {
  return mutate((state) => {
    const at = iso(now());
    const thread: StoredThread = { id: `thr_${++state.seq}`, userId, title, createdAt: at, updatedAt: at, messages: [] };
    state.threads.push(thread);
    return thread;
  });
}

/** Adds a message. The first user message names an untitled thread. */
export function appendAgentMessage(threadId: string, message: AgentMessage): StoredThread {
  return mutate((state) => {
    const thread = state.threads.find((item) => item.id === threadId);
    if (!thread) throw new ApiError("Conversation was not found.", 404);
    thread.messages.push(message);
    thread.updatedAt = message.createdAt;
    const text = messageText(message);
    if (thread.title === NEW_THREAD_TITLE && message.role === "USER" && text) thread.title = text.length > 48 ? `${text.slice(0, 47).trimEnd()}…` : text;
    return thread;
  });
}

export function messageText(message: AgentMessage): string {
  return message.parts.flatMap((part) => (part.type === "TEXT" ? [part.text] : [])).join(" ").trim();
}

export function agentTraces(threadId?: string): AgentTrace[] {
  return readStore().traces.filter((trace) => !threadId || trace.threadId === threadId)
    .map(({ messageId, model, latencyMs, firstTokenMs, inputTokens, outputTokens, costUsd, toolCalls, confirmationCheck }) =>
      ({ messageId, model, latencyMs, firstTokenMs, inputTokens, outputTokens, costUsd, toolCalls, confirmationCheck }));
}

export function appendAgentTrace(threadId: string, trace: AgentTrace) {
  mutate((state) => { state.traces.push({ ...trace, threadId }); });
}

/* ------------------------------------------------------------------------------------
 * Seed: Tola Sample and her invented recipients, cards, history and one Remi conversation
 * ---------------------------------------------------------------------------------- */

const COUNTRY_CODE: Record<string, string> = { NG: "+234", GH: "+233", US: "+1", GB: "+44" };

/** Invented contact details for the recipient notice. */
export function contactFor(recipient: Pick<Recipient, "name" | "country" | "accountEnding">) {
  const first = recipient.name.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, "") || "recipient";
  return { phone: `${COUNTRY_CODE[recipient.country] ?? "+44"} 800 000 ${recipient.accountEnding}`, email: `${first}.${recipient.accountEnding}@example.com` };
}

const SEED_RECIPIENTS: Array<Omit<StoredRecipient, "userId" | "contact">> = [
  { id: "rcp_1", name: "Ada Example", nickname: null, currency: "NGN", country: "NG", payoutType: "BANK", bankName: "Sample Bank", accountEnding: "4821", verifiedName: true, details: { bankCode: "sample-bank", accountNumber: "0000004821" } },
  { id: "rcp_2", name: "Chidi Sample", nickname: null, currency: "NGN", country: "NG", payoutType: "BANK", bankName: "Test Bank", accountEnding: "7730", verifiedName: true, details: { bankCode: "test-bank", accountNumber: "0000007730" } },
  { id: "rcp_3", name: "Bisi Example", nickname: "Mum", currency: "NGN", country: "NG", payoutType: "BANK", bankName: "Demo Bank", accountEnding: "3318", verifiedName: true, details: { bankCode: "demo-bank", accountNumber: "0000003318" } },
  // The PRD's demo script: "his account number is 00909989".
  { id: "rcp_4", name: "Michael Example", nickname: null, currency: "USD", country: "US", payoutType: "BANK", bankName: "Example Bank", accountEnding: "9989", verifiedName: true, details: { routingNumber: "000000000", accountNumber: "00909989" } },
  { id: "rcp_5", name: "Kofi Demo", nickname: null, currency: "GHS", country: "GH", payoutType: "MOBILE_MONEY", bankName: "MTN Mobile Money", accountEnding: "5521", verifiedName: true, details: { network: "mtn", phoneNumber: "0240005521" } },
  { id: "rcp_6", name: "Esi Placeholder", nickname: null, currency: "GHS", country: "GH", payoutType: "BANK", bankName: "Sample Bank Ghana", accountEnding: "0417", verifiedName: false, details: { bankCode: "sample-bank-gh", accountNumber: "0000000000417" } },
];

const DAY = 86_400_000;

function seedState(): StoreState {
  const time = now();
  const state: StoreState = {
    version: 1, seq: 100, receiptSeq: 122, currentUserId: DEMO_USER_ID, controls: { ...DEFAULT_CONTROLS },
    users: [], recipients: [], paymentMethods: [], quotes: [], market: { moves: {}, counted: [] }, intents: [],
    transfers: [], calls: [], journal: [], outbox: [], notifications: [], threads: [], traces: [],
  };
  state.users.push({
    id: DEMO_USER_ID, name: "Tola Sample", email: "sample.user@example.com", phone: "+447700900123", country: "GB",
    createdAt: iso(time - 120 * DAY),
    pin: "1234", pinFailures: 0, pinLockedUntil: null,
    mfa: { enabled: true, pendingSecret: null, recoveryCodesRemaining: 8 },
    kyc: { tier: "STANDARD", status: "APPROVED", rejectionReason: null, submittedAt: time - 110 * DAY, decidesAt: time - 110 * DAY, outcome: "APPROVE" },
    onboarding: (["SET_PIN", "ENABLE_MFA", "KYC_INTRO", "MEET_REMI"] as const).map((step) => ({ step, done: true, required: step === "SET_PIN" })),
    preferences: { emailReceipts: true, recipientNotice: "SMS", productNews: false },
  });
  state.recipients = SEED_RECIPIENTS.map((recipient) => ({ ...recipient, userId: DEMO_USER_ID, contact: contactFor(recipient) }));
  state.paymentMethods = [
    { id: "pm_1", userId: DEMO_USER_ID, type: "CARD", label: "Visa ending 4242", brand: "Visa", last4: "4242", expires: "12/29", isDefault: true, outcome: null },
    { id: "pm_2", userId: DEMO_USER_ID, type: "BANK_TRANSFER", label: "Bank transfer", brand: null, last4: null, expires: null, isDefault: false, outcome: null },
  ];

  // History, newest first. Each runs through the same schedule as a live transfer, in the past.
  const fast: Partial<ProviderControls> = { ...DEFAULT_CONTROLS, stepSeconds: 2 };
  const history: Array<{ recipient: string; amount: number; source?: string; daysAgo: number; reference?: string; channel?: "REMI" | "CLASSIC"; payout?: ProviderControls["payout"]; method?: string }> = [
    { recipient: "rcp_1", amount: 120, daysAgo: 1, reference: "School fees", channel: "REMI" },
    { recipient: "rcp_3", amount: 300, daysAgo: 8 },
    { recipient: "rcp_2", amount: 80, daysAgo: 12, payout: "FAIL" },
    { recipient: "rcp_4", amount: 150, daysAgo: 15 },
    { recipient: "rcp_5", amount: 50, daysAgo: 20 },
    { recipient: "rcp_1", amount: 60, daysAgo: 31, method: "pm_2" },
    { recipient: "rcp_2", amount: 40, daysAgo: 44 },
    { recipient: "rcp_3", amount: 200, daysAgo: 52, reference: "Rent" },
    { recipient: "rcp_1", amount: 75, source: "USD", daysAgo: 60 },
    { recipient: "rcp_4", amount: 90, daysAgo: 75 },
  ];
  history.forEach((item, index) => {
    const recipient = state.recipients.find((entry) => entry.id === item.recipient)!;
    const source = item.source ?? "GBP";
    const start = time - item.daysAgo * DAY + 3_600_000 * (index % 5);
    const rate = MOCK_RATES[`${source}-${recipient.currency}`]!;
    const quote: Quote = {
      id: `quo_seed_${index + 1}`, sourceCurrency: source, targetCurrency: recipient.currency,
      ...priceQuote({ sourceCurrency: source, targetCurrency: recipient.currency, sourceAmount: item.amount }, rate),
      rate, deliveryEstimate: ARRIVAL, expiresAt: iso(start + 30_000),
    };
    const method = state.paymentMethods.find((entry) => entry.id === (item.method ?? "pm_1"))!;
    writeTransfer(state, {
      userId: DEMO_USER_ID, intentId: index === 0 ? "int_1" : null, threadId: index === 0 ? "thr_1" : null,
      channel: item.channel ?? "CLASSIC", recipient: stripRecipient(recipient), paymentMethod: stripMethod(method), quote,
      reference: item.reference ?? null, start, controls: { ...fast, payout: item.payout ?? "SUCCESS" },
    }, `trf_${index + 1}`);
    if (index === 0) {
      state.quotes.push(quote);
      state.market.counted.push(quote.id);
    }
  });

  // The Remi conversation that paid Ada (the newest transfer): slip, timeline and receipt cards.
  const ada = state.transfers.find((transfer) => transfer.id === "trf_1")!;
  state.intents.push({
    id: "int_1", userId: DEMO_USER_ID, status: "CONFIRMED", channel: "REMI", threadId: "thr_1", recipient: ada.recipient,
    quoteId: "quo_seed_1", paymentMethod: ada.paymentMethod, reference: "School fees", edited: "source", transferId: "trf_1", createdAt: ada.createdAt - 20_000,
  });
  const askedAt = iso(ada.createdAt - 25_000);
  const slipAt = iso(ada.createdAt - 22_000);
  const doneAt = iso(ada.createdAt + 12_000);
  state.threads.push({
    id: "thr_1", userId: DEMO_USER_ID, title: "Send £120 to Ada for school fees", createdAt: askedAt, updatedAt: doneAt,
    messages: [
      { id: "msg_1", role: "USER", createdAt: askedAt, parts: [{ type: "TEXT", text: "Send £120 to Ada for school fees" }] },
      { id: "msg_2", role: "REMI", createdAt: slipAt, parts: [
        { type: "TEXT", text: "Here is the payment slip for Ada Example. Check it, then confirm with your PIN." },
        { type: "CARD", card: { kind: "PAYMENT_SLIP", intentId: "int_1" } },
      ] },
      { id: "msg_3", role: "REMI", createdAt: doneAt, parts: [
        { type: "TEXT", text: "Done. Ada Example has been paid. Here is the status and your receipt." },
        { type: "CARD", card: { kind: "STATUS_TIMELINE", transferId: "trf_1" } },
        { type: "CARD", card: { kind: "RECEIPT", transferId: "trf_1" } },
      ] },
    ],
  });
  state.traces.push(
    { threadId: "thr_1", messageId: "msg_2", model: "remi-demo-1", latencyMs: 1840, firstTokenMs: 420, inputTokens: 1260, outputTokens: 96, costUsd: 0.0041,
      toolCalls: [
        { name: "find_recipient", input: "{\"query\":\"Ada\"}", output: "{\"recipientId\":\"rcp_1\"}", durationMs: 120 },
        { name: "create_payment_intent", input: "{\"recipientId\":\"rcp_1\",\"sourceCurrency\":\"GBP\",\"sourceAmount\":120,\"reference\":\"School fees\"}", output: "{\"intentId\":\"int_1\"}", durationMs: 310 },
      ], confirmationCheck: null },
    { threadId: "thr_1", messageId: "msg_3", model: "remi-demo-1", latencyMs: 960, firstTokenMs: 300, inputTokens: 1580, outputTokens: 54, costUsd: 0.0038,
      toolCalls: [{ name: "get_transfer", input: "{\"transferId\":\"trf_1\"}", output: "{\"status\":\"COMPLETED\"}", durationMs: 90 }],
      confirmationCheck: { intentId: "int_1", slipHash: "seeded", executedHash: "seeded", match: true } },
  );

  // A few older notifications: the KYC upgrade and the authenticator.
  state.notifications.push(
    { id: "ntf_kyc", userId: DEMO_USER_ID, kind: "KYC", title: "Your identity is verified", body: "You can now send up to 5,000 USD in one transfer.", createdAt: iso(time - 110 * DAY), read: true, href: "/profile/limits" },
    { id: "ntf_mfa", userId: DEMO_USER_ID, kind: "SECURITY", title: "Authenticator app turned on", body: "Payments above 100 USD now need a code from your authenticator app.", createdAt: iso(time - 100 * DAY), read: true, href: "/profile/security" },
  );
  // Older notices have been seen.
  for (const item of state.notifications) if (Date.parse(item.createdAt) < time - 2 * DAY) item.read = true;
  state.calls.push({ at: iso(time - 110 * DAY), provider: PROVIDER.kyc, operation: "verify", outcome: "OK", latencyMs: 6000, detail: "Document and selfie matched (simulated).", userId: DEMO_USER_ID, transferId: null });
  return state;
}

/** The PaymentMethod as the contract has it, without the mock's own fields. */
export function stripMethod({ id, type, label, brand, last4, expires, isDefault }: StoredPaymentMethod): PaymentMethod {
  return { id, type, label, brand, last4, expires, isDefault };
}

/** The Recipient as the contract has it, without the mock's own fields. */
export function stripRecipient({ id, name, nickname, currency, country, payoutType, bankName, accountEnding, verifiedName }: StoredRecipient): Recipient {
  return { id, name, nickname, currency, country, payoutType, bankName, accountEnding, verifiedName };
}

export { PROVIDER as PROVIDERS };
