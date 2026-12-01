import { checkField, cleanValues } from "../field-validation";
import { formatMoney } from "../format";
import { mockAgent, mockAgentReply } from "./mock-agent";
import {
  CORRIDORS, NEXT_TIER, activityView, addNotification, agentThreadsFor, cancelTransfer as cancelStoredTransfer,
  contactFor, corridorFor, createAgentThread, createQuote as createStoredQuote, currentRate, currentUser, findQuote,
  findThread, findTransfer, findUser, kycView, limitsFor, messageText, mutate, now, readStore, setCurrentUser, startTransfer,
  storeTransfers, stripMethod, stripRecipient, toUsd, transferStatus, transferView, usageThisMonthUsd, visibleNotifications,
  PROVIDERS, type StoreUser, type StoredIntent, type StoredRecipient, type StoredThread, type StoredTransfer,
} from "./mock-store";
import {
  ApiError, AuthApiError, ChallengeRequest, KycDocumentType, LoginRequest, PIN_PATTERN, PaymentApiError, Preferences,
  RegisterRequest, ResendChallengeRequest,
  type Activity, type ActivityQuery, type AgentThread, type AgentThreadDetail, type AuthAuthenticated, type AuthChallenge,
  type AuthResult, type ChallengeMethod, type ConfirmErrorInfo, type DemoCard, type Kyc, type LimitCheck, type Money,
  type NameCheck, type Onboarding, type PaymentIntent, type PayoutType, type Profile, type Receipt, type RecipientRequest,
  type RecipientRequirements, type RemiApi, type SecuritySettings, type Session, type TransferDetail,
} from "./types";

/**
 * The mock backend (Remi Boost). Every name, amount, rate and fee is invented sample data. State
 * lives in `mock-store.ts`, kept in sessionStorage so a reload keeps the demo going; see that
 * file for how transfers move through their states without timers.
 */
const hasBrowser = () => typeof window !== "undefined";
/** Feels like a network in the browser; answers at once in unit tests. */
const delay = <T,>(value: T, ms = 250) => (hasBrowser() ? new Promise<T>((resolve) => setTimeout(() => resolve(value), ms)) : Promise.resolve(value));
const later = async <T,>(work: () => T, ms = 250): Promise<T> => { await delay(null, ms); return work(); };

function notFound(what: string): never {
  throw new ApiError(`${what} was not found.`, 404);
}

/** Shown on the auth screens and in tests in mock mode only. Not real credentials. */
export const mockDemo = {
  password: "demo-password", code: "123456", pin: "1234", maxFailedAttempts: 5, lockMinutes: 15, maxResends: 3,
} as const;

/* ------------------------------------------------------------------------------------
 * Test hooks in sessionStorage
 * ---------------------------------------------------------------------------------- */

/** sessionStorage key for the signed-in flag. The value is "1" or the key is absent. */
export const MOCK_SESSION_KEY = "remi.mock.signedIn";
/**
 * sessionStorage key: milliseconds an indicative quote lasts (default 30 minutes). Read on every
 * quote, so the "rate changed" state can be tested.
 */
export const MOCK_QUOTE_TTL_KEY = "remi.mock.quoteTtlMs";
/** sessionStorage key: milliseconds a payment slip holds its quote (default 30 seconds, as in the PRD). */
export const MOCK_INTENT_TTL_KEY = "remi.mock.intentTtlMs";
export { MOCK_CONTROLS_KEY, MOCK_STORE_KEY } from "./mock-store";

function ttlFrom(key: string, fallback: number): number {
  if (!hasBrowser()) return fallback;
  try {
    const value = Number(window.sessionStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  } catch {
    return fallback;
  }
}
const quoteTtlMs = () => ttlFrom(MOCK_QUOTE_TTL_KEY, 30 * 60_000);
const intentTtlMs = () => ttlFrom(MOCK_INTENT_TTL_KEY, 30_000);

/* ------------------------------------------------------------------------------------
 * Recipients: requirements per currency and payout type. Banks, networks and formats are invented.
 * ---------------------------------------------------------------------------------- */

const NG_BANKS = [
  { value: "sample-bank", label: "Sample Bank" },
  { value: "test-bank", label: "Test Bank" },
  { value: "demo-bank", label: "Demo Bank" },
  { value: "demo-microfinance", label: "Demo Microfinance Bank" },
  { value: "placeholder-trust", label: "Placeholder Trust Bank" },
];
const GH_BANKS = [
  { value: "sample-bank-gh", label: "Sample Bank Ghana" },
  { value: "test-bank-gh", label: "Test Bank Ghana" },
  { value: "demo-savings-gh", label: "Demo Savings and Loans" },
];
const GH_NETWORKS = [
  { value: "mtn", label: "MTN Mobile Money" },
  { value: "telecel", label: "Telecel Cash" },
  { value: "airteltigo", label: "AirtelTigo Money" },
];

type Form = Omit<RecipientRequirements, "payoutType" | "payoutTypes">;
const FORMS: Record<string, Partial<Record<PayoutType, Form>>> = {
  NGN: { BANK: { currency: "NGN", nameCheck: true, fields: [
    { key: "bankCode", label: "Bank", type: "select", required: true, options: NG_BANKS },
    { key: "accountNumber", label: "Account number", type: "text", required: true, minLength: 10, maxLength: 10, pattern: "\\d{10}", example: "0000000000", helpText: "10 digits.", inputMode: "numeric" },
  ] } },
  USD: { BANK: { currency: "USD", nameCheck: false, fields: [
    { key: "routingNumber", label: "Routing number", type: "text", required: true, minLength: 9, maxLength: 9, pattern: "\\d{9}", example: "000000000", helpText: "9 digits.", inputMode: "numeric" },
    { key: "accountNumber", label: "Account number", type: "text", required: true, minLength: 4, maxLength: 17, pattern: "\\d{4,17}", example: "000000000000", helpText: "4 to 17 digits.", inputMode: "numeric" },
  ] } },
  GHS: {
    BANK: { currency: "GHS", nameCheck: true, fields: [
      { key: "bankCode", label: "Bank", type: "select", required: true, options: GH_BANKS },
      { key: "accountNumber", label: "Account number", type: "text", required: true, minLength: 10, maxLength: 16, pattern: "\\d{10,16}", example: "0000000000000", helpText: "10 to 16 digits.", inputMode: "numeric" },
    ] },
    MOBILE_MONEY: { currency: "GHS", nameCheck: true, fields: [
      { key: "network", label: "Mobile money network", type: "select", required: true, options: GH_NETWORKS },
      { key: "phoneNumber", label: "Mobile money number", type: "text", required: true, minLength: 10, maxLength: 10, pattern: "0\\d{9}", example: "0240000000", helpText: "10 digits, starting with 0.", inputMode: "numeric" },
    ] },
  },
};
const COUNTRY_OF: Record<string, string> = { NGN: "NG", USD: "US", GHS: "GH" };

function requirementsFor(currency: string, payoutType?: PayoutType): RecipientRequirements {
  const forms = FORMS[currency];
  if (!forms) throw new ApiError("Recipients in that currency are not supported.", 422);
  const payoutTypes = Object.keys(forms) as PayoutType[];
  const chosen = payoutType ?? payoutTypes[0]!;
  const form = forms[chosen];
  if (!form) throw new ApiError("That way of receiving money is not offered for that currency.", 422);
  return { ...form, payoutType: chosen, payoutTypes };
}

/** Validates the way a real backend would, with the rules it publishes. Returns trimmed values. */
function validRecipient(request: RecipientRequest): RecipientRequest & { payoutType: PayoutType } {
  const { fields } = requirementsFor(request.currency, request.payoutType);
  const name = request.name.trim();
  if (!name) throw new ApiError("The account holder's name is missing.", 422);
  const broken = fields.find((field) => checkField(field, request.details[field.key]));
  if (broken) throw new ApiError(`${broken.label} is not valid.`, 422);
  return { name, currency: request.currency, payoutType: request.payoutType, nickname: request.nickname?.trim() || undefined, details: cleanValues(fields, request.details) };
}

/**
 * Only where the requirements say `nameCheck: true`; otherwise 422. On the name in any letter case,
 * first match wins: "close" CLOSE_MATCH (suggesting "Clara" in its place), "wrong" NO_MATCH,
 * "offline" UNAVAILABLE, anything else MATCH.
 */
function checkName(request: RecipientRequest): NameCheck {
  if (!requirementsFor(request.currency, request.payoutType).nameCheck) throw new ApiError("Name checks are not offered for that account.", 422);
  return nameResult(validRecipient(request).name);
}
function nameResult(name: string): NameCheck {
  if (/close/i.test(name)) return { status: "CLOSE_MATCH", suggestedName: name.replace(/close/gi, "Clara") };
  if (/wrong/i.test(name)) return { status: "NO_MATCH" };
  if (/offline/i.test(name)) return { status: "UNAVAILABLE" };
  return { status: "MATCH" };
}

function recipientFields(request: RecipientRequest) {
  const valid = validRecipient(request);
  const { fields, nameCheck } = requirementsFor(valid.currency, valid.payoutType);
  const choice = fields.find((field) => field.type === "select");
  const account = valid.details.accountNumber ?? valid.details.phoneNumber ?? "";
  return {
    name: valid.name, nickname: valid.nickname ?? null, currency: valid.currency, country: COUNTRY_OF[valid.currency] ?? "GB",
    payoutType: valid.payoutType,
    bankName: choice?.options?.find((option) => option.value === valid.details[choice.key])?.label ?? "Example Bank",
    accountEnding: account.slice(-4),
    verifiedName: nameCheck && nameResult(valid.name).status === "MATCH",
    details: valid.details,
  };
}

const userRecipients = (userId: string) => readStore().recipients.filter((recipient) => recipient.userId === userId);
function ownRecipient(id: string): StoredRecipient {
  return userRecipients(currentUser().id).find((recipient) => recipient.id === id) ?? notFound("Recipient");
}

/* ------------------------------------------------------------------------------------
 * Payment methods
 * ---------------------------------------------------------------------------------- */

const DEMO_CARDS: Array<DemoCard & { brand: string; last4: string }> = [
  { token: "tok_demo_4242", label: "Visa ending 4242: the charge succeeds", outcome: "SUCCESS", brand: "Visa", last4: "4242" },
  { token: "tok_demo_0002", label: "Visa ending 0002: the charge is declined", outcome: "DECLINE", brand: "Visa", last4: "0002" },
  { token: "tok_demo_0119", label: "Mastercard ending 0119: the charge times out", outcome: "TIMEOUT", brand: "Mastercard", last4: "0119" },
  { token: "tok_demo_3155", label: "Visa ending 3155: the charge is delayed", outcome: "DELAYED", brand: "Visa", last4: "3155" },
];

const userMethods = (userId: string) => readStore().paymentMethods.filter((method) => method.userId === userId);
function ownMethod(id: string) {
  return userMethods(currentUser().id).find((method) => method.id === id) ?? notFound("Payment method");
}

/* ------------------------------------------------------------------------------------
 * Payment intents: the slip
 * ---------------------------------------------------------------------------------- */

const MFA_THRESHOLD: Money = { amount: 100, currency: "USD" };

/** FNV-1a over two lanes: deterministic, so the same slip always has the same hash. */
function hash(text: string): string {
  let a = 2166136261;
  let b = 3735928559;
  for (const char of text) {
    a = Math.imul(a ^ char.charCodeAt(0), 16777619) >>> 0;
    b = Math.imul(b ^ char.charCodeAt(0), 2246822519) >>> 0;
  }
  return `h_${a.toString(16).padStart(8, "0")}${b.toString(16).padStart(8, "0")}`;
}

function intentHash(intent: StoredIntent): string {
  const quote = findQuote(intent.quoteId)!;
  return hash([intent.recipient.id, quote.sourceAmount, quote.sourceCurrency, quote.targetAmount, quote.targetCurrency, quote.id, intent.paymentMethod.id].join("|"));
}

/** An authenticator code is asked for above the 100 USD equivalent, when the user has one set up. */
const needsMfa = (user: StoreUser, charge: Money) => user.mfa.enabled && toUsd(charge.amount, charge.currency) > MFA_THRESHOLD.amount;

const usd = (amount: number) => formatMoney({ amount, currency: "USD" });

/** Whether the user's tier allows this charge, worked out the way a backend would. */
function limitCheck(user: StoreUser, charge: Money, excludeTransferId: string | null, at = now()): LimitCheck {
  const value = toUsd(charge.amount, charge.currency);
  const kyc = kycView(user, at);
  const limits = limitsFor(kyc.tier);
  const next = NEXT_TIER[kyc.tier];
  const nextLimits = next ? limitsFor(next) : null;
  const excluded = excludeTransferId ? findTransfer(excludeTransferId) : undefined;
  const used = usageThisMonthUsd(user.id, at) - (excluded ? toUsd(excluded.charge.amount, excluded.charge.currency) : 0);
  const refuse = (reason: NonNullable<LimitCheck["reason"]>, fits: boolean, message: string): LimitCheck => {
    if (fits && kyc.status === "IN_REVIEW") {
      return { allowed: false, reason: "KYC_IN_REVIEW", tierNeeded: next, message: "Your identity check is in progress. You can send this amount once it is approved." };
    }
    return { allowed: false, reason, tierNeeded: fits ? next : null, message: fits && nextLimits ? `${message} Verify your identity to send more.` : message };
  };
  if (value > limits.perTransfer.amount) {
    const fits = nextLimits !== null && value <= nextLimits.perTransfer.amount;
    return refuse("PER_TRANSFER", fits, kyc.tier === "NONE"
      ? "Verify your email address and phone number to start sending."
      : `You can send up to ${usd(limits.perTransfer.amount)} in one transfer at your verification level.`);
  }
  if (used + value > limits.monthly.amount) {
    const fits = nextLimits !== null && used + value <= nextLimits.monthly.amount;
    return refuse("MONTHLY", fits, `This would take you over your monthly limit of ${usd(limits.monthly.amount)}. You have ${usd(Math.max(0, limits.monthly.amount - used))} left this month.`);
  }
  return { allowed: true, reason: null, tierNeeded: null, message: null };
}

function intentView(intent: StoredIntent, at = now()): PaymentIntent {
  const quote = findQuote(intent.quoteId)!;
  const user = findUser(intent.userId)!;
  const charge = { amount: quote.sourceAmount, currency: quote.sourceCurrency };
  const expired = intent.status === "OPEN" && Date.parse(quote.expiresAt) <= at;
  return {
    id: intent.id, status: expired ? "EXPIRED" : intent.status, channel: intent.channel, threadId: intent.threadId,
    recipient: intent.recipient, quote, paymentMethod: intent.paymentMethod, charge, reference: intent.reference,
    confirmationHash: intentHash(intent), requiresMfa: needsMfa(user, charge), limit: limitCheck(user, charge, intent.transferId, at),
    transferId: intent.transferId,
  };
}

function ownIntent(id: string): StoredIntent {
  const user = currentUser();
  return readStore().intents.find((intent) => intent.id === id && intent.userId === user.id) ?? notFound("Payment");
}

function intentQuote(recipientCurrency: string, sourceCurrency: string, amounts: { sourceAmount?: number; targetAmount?: number }) {
  return createStoredQuote({ sourceCurrency, targetCurrency: recipientCurrency, ...amounts }, intentTtlMs());
}

function newIntent(input: {
  user: StoreUser; recipient: StoredRecipient; sourceCurrency: string; sourceAmount?: number; targetAmount?: number;
  paymentMethodId?: string; reference?: string | null; channel: "REMI" | "CLASSIC"; threadId?: string | null;
}): PaymentIntent {
  const { user, recipient } = input;
  if (!corridorFor(input.sourceCurrency, recipient.currency, recipient.payoutType)) {
    throw new ApiError(`Remi does not send from ${input.sourceCurrency} to ${recipient.currency} for this recipient.`, 422);
  }
  const methods = userMethods(user.id);
  const method = input.paymentMethodId
    ? methods.find((item) => item.id === input.paymentMethodId) ?? notFound("Payment method")
    : methods.find((item) => item.isDefault) ?? methods[0];
  if (!method) throw new ApiError("Add a way to pay first.", 422);
  const amounts = input.targetAmount != null ? { targetAmount: input.targetAmount } : { sourceAmount: input.sourceAmount ?? 0 };
  const quote = intentQuote(recipient.currency, input.sourceCurrency, amounts);
  const intent = mutate((state): StoredIntent => {
    const created: StoredIntent = {
      id: `int_${++state.seq}`, userId: user.id, status: "OPEN", channel: input.channel, threadId: input.threadId ?? null,
      recipient: stripRecipient(recipient), quoteId: quote.id, paymentMethod: stripMethod(method),
      reference: input.reference?.trim() || null, edited: input.targetAmount != null ? "target" : "source", transferId: null, createdAt: now(),
    };
    state.intents.push(created);
    return created;
  });
  return intentView(intent);
}

const payError = (message: string, status: number, info: ConfirmErrorInfo) => new PaymentApiError(message, status, info);

/** Checks in the order the contract lists, then starts the transfer. */
function confirmIntent(request: { intentId: string; confirmationHash: string; pin: string; mfaCode?: string }): TransferDetail {
  const intent = ownIntent(request.intentId);
  const view = intentView(intent);
  if (view.status !== "OPEN") throw payError("This quote has expired. Get a new quote, then confirm again.", 410, { code: "QUOTE_EXPIRED" });
  if (request.confirmationHash !== view.confirmationHash) throw payError("This payment has changed since it was shown. Check the figures, then confirm again.", 409, { code: "HASH_MISMATCH" });
  const user = currentUser();
  if (!user.pin) throw payError("Set a PIN to confirm payments.", 403, { code: "PIN_NOT_SET" });
  const time = now();
  const lockedError = (until: number) => payError("Too many wrong PINs. Your PIN is locked for now.", 423, { code: "PIN_LOCKED", lockedUntil: new Date(until).toISOString() });
  if (user.pinLockedUntil !== null && user.pinLockedUntil > time) throw lockedError(user.pinLockedUntil);
  if (request.pin !== user.pin) {
    const failures = mutate((state) => {
      const stored = state.users.find((item) => item.id === user.id)!;
      if (stored.pinLockedUntil !== null && stored.pinLockedUntil <= time) stored.pinLockedUntil = null;
      stored.pinFailures += 1;
      if (stored.pinFailures >= mockDemo.maxFailedAttempts) {
        stored.pinFailures = 0;
        stored.pinLockedUntil = time + mockDemo.lockMinutes * 60_000;
      }
      return stored.pinLockedUntil ? -1 : stored.pinFailures;
    });
    if (failures < 0) {
      addNotification(user.id, { kind: "SECURITY", title: "Your PIN is locked", body: "Too many wrong PINs were entered. Try again later.", href: "/profile/security" });
      throw lockedError(time + mockDemo.lockMinutes * 60_000);
    }
    throw payError("That PIN is not right.", 401, { code: "PIN_INVALID", attemptsRemaining: mockDemo.maxFailedAttempts - failures });
  }
  mutate((state) => { const stored = state.users.find((item) => item.id === user.id)!; stored.pinFailures = 0; stored.pinLockedUntil = null; });
  if (view.requiresMfa && !request.mfaCode) throw payError("Enter the code from your authenticator app.", 401, { code: "MFA_REQUIRED" });
  if (view.requiresMfa && request.mfaCode !== mockDemo.code) throw payError("That code is not right.", 401, { code: "MFA_INVALID" });
  if (!view.limit.allowed) throw payError(view.limit.message ?? "This payment is over your limit.", 403, { code: "LIMIT_EXCEEDED" });
  const transfer = startTransfer({
    userId: user.id, intentId: intent.id, threadId: intent.threadId, channel: intent.channel,
    recipient: intent.recipient, paymentMethod: intent.paymentMethod, quote: view.quote, reference: intent.reference,
  });
  mutate((state) => {
    const stored = state.intents.find((item) => item.id === intent.id)!;
    stored.status = "CONFIRMED";
    stored.transferId = transfer.id;
  });
  // A slip from a Remi conversation: the live timeline goes into that thread (mock-agent.ts).
  if (intent.threadId) {
    mockAgent().confirmed({
      threadId: intent.threadId, intentId: intent.id, transferId: transfer.id, recipientName: intent.recipient.name,
      slipHash: request.confirmationHash, executedHash: view.confirmationHash,
    });
  }
  return transferView(transfer);
}

/* ------------------------------------------------------------------------------------
 * Transfers, receipts and activity
 * ---------------------------------------------------------------------------------- */

function ownTransfer(id: string, what = "Transfer"): StoredTransfer {
  const transfer = findTransfer(id);
  if (!transfer || transfer.userId !== currentUser().id) notFound(what);
  return transfer;
}

function receiptFor(transfer: StoredTransfer): Receipt {
  const user = findUser(transfer.userId);
  return {
    transferId: transfer.id, number: transfer.receiptNumber, issuedAt: new Date(transfer.createdAt).toISOString(),
    senderName: user?.name ?? "", recipient: transfer.recipient, sourceAmount: transfer.sourceAmount,
    fee: { amount: transfer.fee.total, currency: transfer.sourceAmount.currency }, charge: transfer.charge, rate: transfer.rate,
    targetAmount: transfer.targetAmount, paymentMethodLabel: transfer.paymentMethod.label, status: transferStatus(transfer),
    shareUrl: `/transactions/${transfer.id}/receipt`, pdfUrl: null,
  };
}

/** Polls the schedule, so a change is seen within half a second. Stops once nothing more can change. */
function subscribe(id: string, onUpdate: (transfer: TransferDetail) => void): () => void {
  let last = "";
  let timer: ReturnType<typeof setInterval> | null = null;
  const stop = () => { if (timer !== null) clearInterval(timer); timer = null; };
  const tick = () => {
    const transfer = findTransfer(id);
    if (!transfer) { stop(); return; }
    const view = transferView(transfer);
    const key = `${view.status}|${view.refund?.status ?? ""}|${view.updatedAt}`;
    if (key !== last) { last = key; onUpdate(view); }
    const time = now();
    if (["COMPLETED", "FAILED", "REFUNDED", "CANCELLED"].includes(view.status) && !transfer.events.some((event) => event.at > time)) stop();
  };
  const first = setTimeout(tick, 0);
  timer = setInterval(tick, 500);
  return () => { clearTimeout(first); stop(); };
}

/* ------------------------------------------------------------------------------------
 * KYC, security, onboarding, profile
 * ---------------------------------------------------------------------------------- */

function kycFor(user: StoreUser): Kyc {
  const view = kycView(user);
  const limits = limitsFor(view.tier);
  const used = usageThisMonthUsd(user.id);
  const next = NEXT_TIER[view.tier];
  return {
    tier: view.tier, status: view.status, limits,
    usage: { thisMonth: { amount: used, currency: "USD" }, remainingThisMonth: { amount: Math.max(0, Math.round((limits.monthly.amount - used) * 100) / 100), currency: "USD" } },
    next: next ? { tier: next, limits: limitsFor(next) } : null,
    rejectionReason: view.rejectionReason,
  };
}

function updateUser<T>(fn: (user: StoreUser) => T): T {
  const id = currentUser().id;
  return mutate((state) => fn(state.users.find((user) => user.id === id)!));
}

function markStep(user: StoreUser, step: Onboarding["steps"][number]["step"]) {
  const entry = user.onboarding.find((item) => item.step === step);
  if (entry) entry.done = true;
}

function securityFor(user: StoreUser): SecuritySettings {
  return {
    pinSet: user.pin !== null,
    pinLocked: user.pinLockedUntil !== null && user.pinLockedUntil > now(),
    mfa: { enabled: user.mfa.enabled, recoveryCodesRemaining: user.mfa.recoveryCodesRemaining },
    mfaThreshold: MFA_THRESHOLD,
  };
}

const MFA_SECRET = "REMI4DEMO7KQ2M5XB3WZ";
const RECOVERY_CODES = ["RB4K-7Q2M", "RB9X-3W5T", "RB2P-8N6C", "RB7H-4J9D", "RB5V-2L3F", "RB8T-6R2G", "RB3M-9K7B", "RB6W-5Z4N"];

const maskPhone = (phone: string) => `${phone.slice(0, 3)} •••• ${phone.slice(-4)}`;

function profileFor(user: StoreUser): Profile {
  return { name: user.name, email: user.email, phone: maskPhone(user.phone), country: user.country, preferences: user.preferences };
}

/* ------------------------------------------------------------------------------------
 * Agent threads
 * ---------------------------------------------------------------------------------- */

function threadSummary(thread: StoredThread): AgentThread {
  const last = [...thread.messages].reverse().map(messageText).find(Boolean) ?? "";
  return { id: thread.id, title: thread.title, updatedAt: thread.updatedAt, preview: last.length > 80 ? `${last.slice(0, 79).trimEnd()}…` : last };
}
/** A copy: the store keeps appending to its own array, which must not reach a screen's state. */
const threadDetail = (thread: StoredThread): AgentThreadDetail => ({ ...threadSummary(thread), messages: structuredClone(thread.messages) });

function ownThread(id: string): StoredThread {
  const thread = findThread(id);
  if (!thread || thread.userId !== currentUser().id) notFound("Conversation");
  return thread;
}

const SUGGESTIONS = ["Send £200 to Ada", "What's the rate to NGN today?", "Where's my last transfer?", "Repeat my last payment"];

/* ------------------------------------------------------------------------------------
 * The API
 * ---------------------------------------------------------------------------------- */

const CURRENCIES = ["GBP", "USD", "NGN", "GHS"];

export const mockApi: RemiApi = {
  getSession: async () => { requireMockSession(); return delay(mockSession()); },
  getCurrencies: () => delay([...CURRENCIES]),
  getActivities: (query: ActivityQuery = {}) => later(() => {
    const size = query.size ?? 5;
    const needle = query.search?.trim().toLowerCase();
    const items: Activity[] = storeTransfers(currentUser().id).map((transfer) => activityView(transfer)).filter((activity) =>
      (!needle || activity.title.toLowerCase().includes(needle) || (activity.reference ?? "").toLowerCase().includes(needle)) &&
      (!query.statuses?.length || query.statuses.includes(activity.status)) &&
      (!query.currency || activity.primaryAmount.currency === query.currency || activity.secondaryAmount?.currency === query.currency));
    const start = query.cursor ? Number(query.cursor) : 0;
    return { items: items.slice(start, start + size), nextCursor: start + size < items.length ? String(start + size) : null };
  }),
  getActivity: (id) => later(() => activityView(ownTransfer(id, "Transaction"))),
  getRecipients: (search) => later(() => {
    const needle = search?.trim().toLowerCase();
    return userRecipients(currentUser().id)
      .filter((recipient) => !needle || recipient.name.toLowerCase().includes(needle) || (recipient.nickname ?? "").toLowerCase().includes(needle))
      .map(stripRecipient);
  }),
  getRecipient: (id) => later(() => stripRecipient(ownRecipient(id))),
  createQuote: (request) => later(() => createStoredQuote(request, quoteTtlMs()), 350),
  cancelTransfer: (id) => later(() => { ownTransfer(id); return activityView(cancelStoredTransfer(id)); }, 400),

  getRecipientRequirements: (currency, payoutType) => later(() => requirementsFor(currency, payoutType)),
  checkRecipientName: (request) => later(() => checkName(request), 400),
  createRecipient: (request) => later(() => {
    const fields = recipientFields(request);
    const user = currentUser();
    return mutate((state) => {
      const recipient: StoredRecipient = { id: `rcp_${++state.seq}`, userId: user.id, ...fields, contact: { phone: "", email: "" } };
      recipient.contact = contactFor(recipient);
      // Newest first, so it is easy to find in the list.
      state.recipients.unshift(recipient);
      return stripRecipient(recipient);
    });
  }, 400),
  updateRecipient: (id, request) => later(() => {
    ownRecipient(id);
    const fields = recipientFields(request);
    return mutate((state) => {
      const recipient = state.recipients.find((item) => item.id === id)!;
      Object.assign(recipient, fields);
      recipient.contact = contactFor(recipient);
      return stripRecipient(recipient);
    });
  }, 400),
  deleteRecipient: (id) => later(() => {
    ownRecipient(id);
    mutate((state) => { state.recipients = state.recipients.filter((item) => item.id !== id); });
  }, 400),

  login: (request) => mockLogin(request),
  completeChallenge: (request) => mockCompleteChallenge(request),
  resendChallenge: (request) => mockResendChallenge(request),
  register: (request) => mockRegister(request),
  logout: () => mockLogout(),

  getEnvironment: () => delay({ name: "Demo", simulated: true }, 100),
  getCorridors: () => delay(CORRIDORS.map((corridor) => ({ ...corridor, payoutTypes: [...corridor.payoutTypes] }))),
  getCorridorRates: () => later(() => CORRIDORS.map((corridor) => ({
    sourceCurrency: corridor.sourceCurrency, targetCurrency: corridor.targetCurrency,
    rate: currentRate(corridor.sourceCurrency, corridor.targetCurrency), asOf: new Date(now()).toISOString(),
  }))),
  getQuote: (id) => later(() => findQuote(id) ?? notFound("Quote")),

  getPaymentMethods: () => later(() => userMethods(currentUser().id).map(stripMethod)),
  getDemoCards: () => delay(DEMO_CARDS.map(({ token, label, outcome }) => ({ token, label, outcome }))),
  addPaymentMethod: (request) => later(() => {
    const user = currentUser();
    const methods = userMethods(user.id);
    if (request.type === "BANK_TRANSFER") {
      const existing = methods.find((method) => method.type === "BANK_TRANSFER");
      if (existing) return stripMethod(existing);
    }
    const card = request.type === "CARD" ? DEMO_CARDS.find((item) => item.token === request.providerToken) : null;
    if (request.type === "CARD" && !card) throw new ApiError("That card could not be added.", 422);
    return mutate((state) => {
      const method = {
        id: `pm_${++state.seq}`, userId: user.id, type: request.type, isDefault: methods.length === 0,
        label: card ? `${card.brand} ending ${card.last4}` : "Bank transfer",
        brand: card?.brand ?? null, last4: card?.last4 ?? null, expires: card ? "12/29" : null, outcome: card?.outcome ?? null,
      };
      state.paymentMethods.push(method);
      return stripMethod(method);
    });
  }, 400),
  removePaymentMethod: (id) => later(() => {
    const removed = ownMethod(id);
    mutate((state) => {
      state.paymentMethods = state.paymentMethods.filter((method) => method.id !== id);
      const rest = state.paymentMethods.filter((method) => method.userId === removed.userId);
      if (removed.isDefault && rest[0]) rest[0].isDefault = true;
    });
  }, 400),
  setDefaultPaymentMethod: (id) => later(() => {
    const chosen = ownMethod(id);
    return mutate((state) => {
      for (const method of state.paymentMethods) if (method.userId === chosen.userId) method.isDefault = method.id === id;
      return stripMethod(state.paymentMethods.find((method) => method.id === id)!);
    });
  }),

  createPaymentIntent: (request) => later(() => newIntent({
    user: currentUser(), recipient: ownRecipient(request.recipientId), sourceCurrency: request.sourceCurrency,
    sourceAmount: request.sourceAmount, targetAmount: request.targetAmount, paymentMethodId: request.paymentMethodId,
    reference: request.reference, channel: request.channel, threadId: request.threadId,
  }), 400),
  getPaymentIntent: (id) => later(() => intentView(ownIntent(id))),
  updatePaymentIntent: (id, request) => later(() => {
    const intent = ownIntent(id);
    if (intent.status !== "OPEN") throw new ApiError("This payment can no longer be changed.", 409);
    const method = request.paymentMethodId ? stripMethod(ownMethod(request.paymentMethodId)) : intent.paymentMethod;
    const old = findQuote(intent.quoteId)!;
    const amounts = request.targetAmount != null ? { targetAmount: request.targetAmount } : request.sourceAmount != null ? { sourceAmount: request.sourceAmount } : null;
    const quote = amounts ? intentQuote(old.targetCurrency, old.sourceCurrency, amounts) : old;
    mutate((state) => {
      const stored = state.intents.find((item) => item.id === id)!;
      stored.paymentMethod = method;
      stored.quoteId = quote.id;
      if (amounts) stored.edited = "targetAmount" in amounts ? "target" : "source";
      if (request.reference !== undefined) stored.reference = request.reference.trim() || null;
    });
    return intentView(ownIntent(id));
  }, 350),
  refreshPaymentIntent: (id) => later(() => {
    const intent = ownIntent(id);
    if (intent.status !== "OPEN") throw new ApiError("This payment can no longer be changed.", 409);
    const old = findQuote(intent.quoteId)!;
    const quote = intentQuote(old.targetCurrency, old.sourceCurrency, intent.edited === "target" ? { targetAmount: old.targetAmount } : { sourceAmount: old.sourceAmount });
    mutate((state) => { state.intents.find((item) => item.id === id)!.quoteId = quote.id; });
    return intentView(ownIntent(id));
  }, 350),
  cancelPaymentIntent: (id) => later(() => {
    const intent = ownIntent(id);
    if (intent.status === "CONFIRMED") throw new ApiError("This payment has already been confirmed.", 409);
    mutate((state) => { state.intents.find((item) => item.id === id)!.status = "CANCELLED"; });
    return intentView(ownIntent(id));
  }),
  confirmPaymentIntent: (request) => later(() => confirmIntent(request), 600),

  getTransfer: (id) => later(() => transferView(ownTransfer(id))),
  subscribeTransfer: (id, onUpdate) => subscribe(id, onUpdate),
  repeatTransfer: (id) => later(() => {
    const transfer = ownTransfer(id);
    if (!transferView(transfer).canRepeat) throw new ApiError("This transfer cannot be repeated.", 409);
    const user = currentUser();
    const method = userMethods(user.id).find((item) => item.id === transfer.paymentMethod.id);
    return newIntent({
      user, recipient: ownRecipient(transfer.recipient.id), sourceCurrency: transfer.sourceAmount.currency, sourceAmount: transfer.sourceAmount.amount,
      paymentMethodId: method?.id, reference: transfer.reference, channel: transfer.channel, threadId: transfer.threadId,
    });
  }, 400),
  getReceipt: (transferId) => later(() => receiptFor(ownTransfer(transferId))),

  getKyc: () => later(() => kycFor(currentUser())),
  submitKyc: (submission) => later(() => {
    const document = KycDocumentType.safeParse(submission.documentType);
    if (!document.success || !(submission.document?.size > 0) || !(submission.selfie?.size > 0)) {
      throw new ApiError("Add a photo of your document and a selfie.", 422);
    }
    const user = currentUser();
    const view = kycView(user);
    if (view.status === "IN_REVIEW") throw new ApiError("Your identity check is already in progress.", 409);
    if (view.tier === "STANDARD") throw new ApiError("Your identity is already verified.", 409);
    return mutate((state) => {
      const stored = state.users.find((item) => item.id === user.id)!;
      const time = now();
      const decidesAt = time + state.controls.kycDelaySeconds * 1000;
      const outcome = state.controls.kyc;
      stored.kyc = { ...stored.kyc, ...view, status: "IN_REVIEW", rejectionReason: null, submittedAt: time, decidesAt, outcome };
      const at = new Date(decidesAt).toISOString();
      if (outcome !== "REVIEW") {
        state.notifications.push(outcome === "APPROVE"
          ? { id: `ntf_${++state.seq}`, userId: user.id, kind: "KYC", title: "Your identity is verified", body: "You can now send up to 5,000.00 USD in one transfer.", createdAt: at, read: false, href: "/profile/limits" }
          : { id: `ntf_${++state.seq}`, userId: user.id, kind: "KYC", title: "We could not verify your identity", body: "Open your limits to see why and try again.", createdAt: at, read: false, href: "/onboarding/kyc/result" });
      }
      state.calls.push({ at, provider: PROVIDERS.kyc, operation: "verify", outcome: outcome === "APPROVE" ? "OK" : outcome === "REJECT" ? "DECLINED" : "REVIEW", latencyMs: state.controls.kycDelaySeconds * 1000, detail: `Document (${document.data}) and selfie checked (simulated).`, userId: user.id, transferId: null });
      return kycFor(stored);
    });
  }, 600),

  getSecurity: () => later(() => securityFor(currentUser())),
  setPin: (pin) => later(() => {
    if (!PIN_PATTERN.test(pin)) throw new ApiError("Your PIN must be 4 to 6 digits.", 422);
    const changed = currentUser().pin !== null;
    const user = updateUser((stored) => {
      stored.pin = pin;
      stored.pinFailures = 0;
      stored.pinLockedUntil = null;
      markStep(stored, "SET_PIN");
      return stored;
    });
    addNotification(user.id, { kind: "SECURITY", title: changed ? "Your PIN was changed" : "Your PIN is set", body: "You will use it to confirm payments.", href: "/profile/security" });
    return securityFor(user);
  }, 400),
  startMfaEnrolment: () => later(() => {
    const user = updateUser((stored) => { stored.mfa.pendingSecret = MFA_SECRET; return stored; });
    return { secret: MFA_SECRET, otpauthUri: `otpauth://totp/Remi:${encodeURIComponent(user.email)}?secret=${MFA_SECRET}&issuer=Remi&digits=6&period=30` };
  }),
  confirmMfaEnrolment: (code) => later(() => {
    const user = currentUser();
    if (!user.mfa.pendingSecret) throw new ApiError("Start setting up your authenticator app first.", 409);
    if (code.trim() !== mockDemo.code) throw new ApiError("That code is not right.", 422);
    updateUser((stored) => {
      stored.mfa = { enabled: true, pendingSecret: null, recoveryCodesRemaining: RECOVERY_CODES.length };
      markStep(stored, "ENABLE_MFA");
    });
    addNotification(user.id, { kind: "SECURITY", title: "Authenticator app turned on", body: "Payments above 100.00 USD now need a code from your authenticator app.", href: "/profile/security" });
    return { recoveryCodes: [...RECOVERY_CODES] };
  }, 400),
  getOnboarding: () => later(() => ({ steps: currentUser().onboarding.map((step) => ({ ...step })) })),
  completeOnboardingStep: (step) => later(() => {
    if (step === "SET_PIN" && currentUser().pin === null) throw new ApiError("Set a PIN to finish this step.", 409);
    return updateUser((stored) => { markStep(stored, step); return { steps: stored.onboarding.map((item) => ({ ...item })) }; });
  }),
  getProfile: () => later(() => profileFor(currentUser())),
  updatePreferences: (preferences) => later(() => {
    const parsed = Preferences.partial().safeParse(preferences);
    if (!parsed.success) throw new ApiError("Those preferences could not be saved.", 422);
    return profileFor(updateUser((stored) => { stored.preferences = { ...stored.preferences, ...parsed.data }; return stored; }));
  }),

  getNotifications: () => later(() => visibleNotifications(currentUser().id)),
  markNotificationsRead: (ids) => later(() => {
    const shown = new Set(visibleNotifications(currentUser().id).map((item) => item.id));
    mutate((state) => {
      for (const item of state.notifications) if (shown.has(item.id) && (!ids || ids.includes(item.id))) item.read = true;
    });
  }),

  getAgentStatus: () => later(() => ({ available: readStore().controls.agentAvailable, suggestions: [...SUGGESTIONS] }), 150),
  getThreads: (search) => later(() => {
    const needle = search?.trim().toLowerCase();
    return agentThreadsFor(currentUser().id)
      .filter((thread) => !needle || thread.title.toLowerCase().includes(needle) || thread.messages.some((message) => messageText(message).toLowerCase().includes(needle)))
      .map(threadSummary);
  }),
  createThread: () => later(() => threadDetail(createAgentThread(currentUser().id))),
  // Remi posts the receipt, or a plain explanation, once a transfer from the thread has ended.
  getThread: (id) => mockAgent().followUp(id).then(() => later(() => threadDetail(ownThread(id)))),
  sendAgentMessage: (request) => mockAgentReply(request),
};

/* ------------------------------------------------------------------------------------
 * Auth mock
 *
 * Stands in for the backend's session cookie with one flag in sessionStorage. The default is
 * signed out. Outside a browser (unit tests in Node) there is no sessionStorage, so the flag lives
 * in memory and starts signed in. Only `getSession` checks the flag; the screens are kept behind
 * it by the session gate. Who is signed in is in the store: logging in with the email of an
 * account registered in this tab signs in as that account, any other email as Tola Sample.
 *
 * Lockout: wrong passwords and wrong codes count together per account (email). The fifth in a row
 * locks that account for 15 minutes; while locked even the right password is refused with 423. A
 * full sign-in resets the count. Challenges and counters are kept in memory, so reloading the page
 * resets them.
 *
 * Registration: an EMAIL code, then an SMS code, then the account exists (KYC BASIC: both are
 * verified), with no PIN and MFA off, and is signed in.
 * ---------------------------------------------------------------------------------- */

let memorySignedIn = true;

type PendingChallenge = {
  email: string; method: ChallengeMethod; resends: number; phone: string;
  /** A sign-up waiting for its email or phone code. */
  registration?: { stage: "EMAIL" | "SMS"; request: RegisterRequest };
};
const pendingChallenges = new Map<string, PendingChallenge>();
type Attempts = { failures: number; lockedUntil: number | null };
const attemptsByAccount = new Map<string, Attempts>();
let challengeCount = 0;

function mockSignedIn(): boolean {
  if (!hasBrowser()) return memorySignedIn;
  try { return window.sessionStorage.getItem(MOCK_SESSION_KEY) === "1"; } catch { return false; }
}

function setMockSignedIn(value: boolean) {
  if (!hasBrowser()) { memorySignedIn = value; return; }
  try {
    if (value) window.sessionStorage.setItem(MOCK_SESSION_KEY, "1");
    else window.sessionStorage.removeItem(MOCK_SESSION_KEY);
  } catch { /* storage blocked: the mock stays signed out */ }
}

function mockSession(): Session {
  const user = currentUser();
  return {
    user: { id: user.id, name: user.name, email: user.email },
    profile: { id: `prf_${user.id.replace(/^usr_/, "")}`, type: "PERSONAL" },
    locale: "en-GB",
    features: {},
  };
}

function requireMockSession() {
  if (!mockSignedIn()) throw new ApiError("You are not logged in.", 401);
}

const accountKey = (email: string) => email.trim().toLowerCase();
const userByEmail = (email: string) => readStore().users.find((user) => accountKey(user.email) === accountKey(email));

function attemptsFor(email: string): Attempts {
  const key = accountKey(email);
  let attempts = attemptsByAccount.get(key);
  if (!attempts || (attempts.lockedUntil !== null && attempts.lockedUntil <= Date.now())) {
    attempts = { failures: 0, lockedUntil: null };
    attemptsByAccount.set(key, attempts);
  }
  return attempts;
}

function lockedError(attempts: Attempts): AuthApiError {
  return new AuthApiError("Too many failed attempts. Log in is locked for now.", 423,
    { lockedUntil: new Date(attempts.lockedUntil ?? Date.now()).toISOString() });
}

function ensureNotLocked(email: string) {
  const attempts = attemptsFor(email);
  if (attempts.lockedUntil !== null) throw lockedError(attempts);
}

/** Counts a wrong password or code. Throws the error to send, which is 423 on the last allowed attempt. */
function recordFailure(email: string, message: string, status: number): never {
  const attempts = attemptsFor(email);
  attempts.failures += 1;
  if (attempts.failures >= mockDemo.maxFailedAttempts) {
    attempts.lockedUntil = Date.now() + mockDemo.lockMinutes * 60_000;
    for (const [id, pending] of pendingChallenges) if (accountKey(pending.email) === accountKey(email)) pendingChallenges.delete(id);
    throw lockedError(attempts);
  }
  throw new AuthApiError(message, status, { attemptsRemaining: mockDemo.maxFailedAttempts - attempts.failures });
}

function destinationHint(method: ChallengeMethod, pending: PendingChallenge): string {
  if (method === "SMS") return `•••• ••• ${pending.phone.slice(-3)}`;
  const [local = "", domain = ""] = pending.email.trim().split("@");
  return `${local.slice(0, 1)}•••@${domain}`;
}

function challengeFor(challengeId: string, pending: PendingChallenge): AuthChallenge {
  return { status: "CHALLENGE", challengeId, method: pending.method, destinationHint: destinationHint(pending.method, pending) };
}

function newChallenge(pending: PendingChallenge): AuthChallenge {
  const challengeId = `chl_${++challengeCount}_${Math.floor(now() % 100_000)}`;
  pendingChallenges.set(challengeId, pending);
  return challengeFor(challengeId, pending);
}

function authenticated(userId: string): AuthAuthenticated {
  setCurrentUser(userId);
  setMockSignedIn(true);
  return { status: "AUTHENTICATED", session: mockSession() };
}

/** Any well-formed email with the demo password gets a one-time code challenge. */
async function mockLogin(request: LoginRequest): Promise<AuthResult> {
  const parsed = LoginRequest.safeParse(request);
  if (!parsed.success) throw new ApiError("Enter a valid email address and your password.", 422);
  await delay(null, 400);
  const { email, password } = parsed.data;
  ensureNotLocked(email);
  if (password !== mockDemo.password) recordFailure(email, "That email or password is not right.", 401);
  const user = userByEmail(email) ?? currentUserOrDemo();
  return newChallenge({ email, method: "SMS", resends: 0, phone: user.phone });
}

function currentUserOrDemo() {
  return readStore().users[0]!;
}

async function mockCompleteChallenge(request: ChallengeRequest): Promise<AuthResult> {
  const parsed = ChallengeRequest.safeParse(request);
  if (!parsed.success) throw new ApiError("Enter the code.", 422);
  await delay(null, 400);
  const pending = pendingChallenges.get(parsed.data.challengeId);
  if (!pending) throw new ApiError("This login attempt has expired. Start again.", 404);
  ensureNotLocked(pending.email);
  if (parsed.data.code !== mockDemo.code) recordFailure(pending.email, "That code is not right.", 422);
  pendingChallenges.delete(parsed.data.challengeId);
  if (pending.registration?.stage === "EMAIL") {
    return newChallenge({ ...pending, method: "SMS", resends: 0, registration: { ...pending.registration, stage: "SMS" } });
  }
  attemptsByAccount.delete(accountKey(pending.email));
  if (pending.registration) return authenticated(createRegisteredUser(pending.registration.request));
  return authenticated((userByEmail(pending.email) ?? currentUserOrDemo()).id);
}

/** The account a finished sign-up creates: BASIC, no PIN, MFA off, onboarding to do. */
function createRegisteredUser(request: RegisterRequest): string {
  return mutate((state) => {
    const time = now();
    const user: StoreUser = {
      id: `usr_${++state.seq}`, name: request.name.trim(), email: request.email.trim(), phone: request.phone, country: request.country,
      createdAt: new Date(time).toISOString(),
      pin: null, pinFailures: 0, pinLockedUntil: null,
      mfa: { enabled: false, pendingSecret: null, recoveryCodesRemaining: 0 },
      kyc: { tier: "BASIC", status: "NOT_STARTED", rejectionReason: null, submittedAt: null, decidesAt: null, outcome: null },
      onboarding: [
        { step: "SET_PIN", done: false, required: true },
        { step: "ENABLE_MFA", done: false, required: false },
        { step: "KYC_INTRO", done: false, required: false },
        { step: "MEET_REMI", done: false, required: false },
      ],
      preferences: { emailReceipts: true, recipientNotice: "SMS", productNews: false },
    };
    state.users.push(user);
    // Bank transfer needs no card details, so a new account can pay with it straight away.
    state.paymentMethods.push({ id: `pm_${++state.seq}`, userId: user.id, type: "BANK_TRANSFER", label: "Bank transfer", brand: null, last4: null, expires: null, isDefault: true, outcome: null });
    return user.id;
  });
}

/** Sends the same challenge again, by the method asked for. The demo code does not change. */
async function mockResendChallenge(request: ResendChallengeRequest): Promise<AuthChallenge> {
  const parsed = ResendChallengeRequest.safeParse(request);
  if (!parsed.success) throw new ApiError("This login attempt has expired. Start again.", 422);
  await delay(null, 400);
  const pending = pendingChallenges.get(parsed.data.challengeId);
  if (!pending) throw new ApiError("This login attempt has expired. Start again.", 404);
  ensureNotLocked(pending.email);
  if (pending.resends >= mockDemo.maxResends) throw new AuthApiError("Too many codes were requested.", 429);
  pending.resends += 1;
  pending.method = parsed.data.method ?? pending.method;
  return challengeFor(parsed.data.challengeId, pending);
}

/** Starts a sign-up: an email code first. An email already registered here is refused with 409. */
async function mockRegister(request: RegisterRequest): Promise<AuthResult> {
  const parsed = RegisterRequest.safeParse(request);
  if (!parsed.success) throw new ApiError("Check your name, email address, phone number and password.", 422);
  await delay(null, 400);
  if (userByEmail(parsed.data.email)) throw new AuthApiError("An account with this email address already exists.", 409);
  return newChallenge({ email: parsed.data.email, method: "EMAIL", resends: 0, phone: parsed.data.phone, registration: { stage: "EMAIL", request: parsed.data } });
}

/** Ends the session and drops pending challenges. Lock counters are kept, as a backend would. */
async function mockLogout(): Promise<void> {
  await delay(null, 200);
  pendingChallenges.clear();
  setMockSignedIn(false);
}
