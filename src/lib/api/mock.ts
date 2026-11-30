import {
  ApiError, type Activity, type ActivityQuery, type Balance, type Quote, type QuoteRequest,
  type Recipient, type RemiApi, type Transfer, type TransferRequest,
} from "./types";
// Add recipient (feature/recipients)
import { checkField, cleanValues } from "../field-validation";
import type { NameCheck, RecipientRequest, RecipientRequirements } from "./types";

/**
 * In-memory mock backend. All names, amounts, rates and fees are invented sample data.
 * State lives in the browser tab and resets on reload.
 */
const delay = <T,>(value: T, ms = 250) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

/** Sample rates against GBP. Not real market rates. */
const RATES: Record<string, number> = { GBP: 1, EUR: 1.18, USD: 1.27, NGN: 2000 };
const FEE_RATE = 0.0045;
const FEE_FIXED_GBP = 0.3;

const balances: Balance[] = [
  { id: "bal_gbp", currency: "GBP", name: "British pound", amount: 1840.55,
    accountDetails: [{ label: "Account holder", value: "Tola Sample" }, { label: "Sort code", value: "00-00-00" }, { label: "Account number", value: "00000000" }] },
  { id: "bal_eur", currency: "EUR", name: "Euro", amount: 312.4,
    accountDetails: [{ label: "Account holder", value: "Tola Sample" }, { label: "IBAN", value: "XX00 0000 0000 0000" }] },
  { id: "bal_usd", currency: "USD", name: "US dollar", amount: 75,
    accountDetails: [{ label: "Account holder", value: "Tola Sample" }, { label: "Account number", value: "000000000" }] },
  { id: "bal_ngn", currency: "NGN", name: "Nigerian naira", amount: 0, accountDetails: [] },
];

const recipients: Recipient[] = [
  { id: "rcp_1", name: "Ada Example", currency: "NGN", country: "NG", bankName: "Sample Bank", accountEnding: "4821" },
  { id: "rcp_2", name: "Ben Placeholder", currency: "GBP", country: "GB", bankName: "Demo Bank", accountEnding: "1099" },
  { id: "rcp_3", name: "Chidi Sample", currency: "NGN", country: "NG", bankName: "Test Bank", accountEnding: "7730" },
  { id: "rcp_4", name: "Dana Mock", currency: "EUR", country: "DE", bankName: "Muster Bank", accountEnding: "5512" },
  { id: "rcp_5", name: "Elif Demo", currency: "USD", country: "US", bankName: "Example Bank", accountEnding: "0246" },
];

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

let activities: Activity[] = [
  { id: "act_1", type: "TRANSFER", direction: "OUT", title: "Ada Example", status: "COMPLETED",
    primaryAmount: { amount: 120, currency: "GBP" }, secondaryAmount: { amount: 238_920, currency: "NGN" }, reference: "School fees", createdAt: daysAgo(1) },
  { id: "act_2", type: "DEPOSIT", direction: "IN", title: "Added to GBP", status: "COMPLETED",
    primaryAmount: { amount: 500, currency: "GBP" }, secondaryAmount: null, reference: null, createdAt: daysAgo(3) },
  { id: "act_3", type: "TRANSFER", direction: "OUT", title: "Dana Mock", status: "IN_PROGRESS",
    primaryAmount: { amount: 80, currency: "GBP" }, secondaryAmount: { amount: 93.6, currency: "EUR" }, reference: null, createdAt: daysAgo(4) },
  { id: "act_4", type: "CONVERSION", direction: "OUT", title: "GBP to EUR", status: "COMPLETED",
    primaryAmount: { amount: 200, currency: "GBP" }, secondaryAmount: { amount: 234.9, currency: "EUR" }, reference: null, createdAt: daysAgo(9) },
  { id: "act_5", type: "TRANSFER", direction: "OUT", title: "Ben Placeholder", status: "CANCELLED",
    primaryAmount: { amount: 25, currency: "GBP" }, secondaryAmount: { amount: 24.59, currency: "GBP" }, reference: "Lunch", createdAt: daysAgo(12) },
  { id: "act_6", type: "DEPOSIT", direction: "IN", title: "Added to USD", status: "COMPLETED",
    primaryAmount: { amount: 75, currency: "USD" }, secondaryAmount: null, reference: null, createdAt: daysAgo(20) },
  { id: "act_7", type: "TRANSFER", direction: "OUT", title: "Chidi Sample", status: "COMPLETED",
    primaryAmount: { amount: 60, currency: "GBP" }, secondaryAmount: { amount: 119_460, currency: "NGN" }, reference: null, createdAt: daysAgo(31) },
  { id: "act_8", type: "TRANSFER", direction: "OUT", title: "Elif Demo", status: "COMPLETED",
    primaryAmount: { amount: 40, currency: "GBP" }, secondaryAmount: { amount: 50.2, currency: "USD" }, reference: null, createdAt: daysAgo(44) },
];

const quotes = new Map<string, Quote>();
let counter = 100;
const nextId = (prefix: string) => `${prefix}_${++counter}`;
const round2 = (value: number) => Math.round(value * 100) / 100;

function notFound(what: string): never {
  throw new ApiError(`${what} was not found.`, 404);
}

function buildQuote(request: QuoteRequest): Quote {
  const from = RATES[request.sourceCurrency];
  const to = RATES[request.targetCurrency];
  if (!from || !to) throw new ApiError("That currency is not supported.", 422);
  // The sample market moves a little each time a quote for this pair has expired (brand-app block).
  const rate = (to / from) * marketFactor(request.sourceCurrency, request.targetCurrency);
  const fixed = FEE_FIXED_GBP * from;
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
  const quote: Quote = {
    id: nextId("quo"),
    sourceCurrency: request.sourceCurrency,
    targetCurrency: request.targetCurrency,
    sourceAmount,
    targetAmount,
    rate,
    fee: { total, items: [{ label: "Variable fee", amount: variable }, { label: "Fixed fee", amount: round2(fixed) }] },
    deliveryEstimate: request.targetCurrency === request.sourceCurrency ? "In seconds" : "Within 1 working day",
    expiresAt: new Date(Date.now() + quoteTtlMs()).toISOString(),
  };
  quotes.set(quote.id, quote);
  return quote;
}

export const mockApi: RemiApi = {
  getSession: async () => { requireMockSession(); return delay(mockSession()); },
  getHomeLayout: () => delay({
    blocks: [
      { type: "SUMMARY" as const, visible: true },
      { type: "ACTIVITY" as const, visible: true },
      { type: "TASKS" as const, visible: true },
      { type: "BALANCES" as const, visible: true },
      { type: "CALCULATOR" as const, visible: true },
    ],
  }),
  getCurrencies: () => delay(Object.keys(RATES)),
  getBalances: () => delay(balances.map((balance) => ({ ...balance }))),
  getBalance: async (id) => delay(balances.find((balance) => balance.id === id) ?? notFound("Balance")),
  getActivities: (query: ActivityQuery = {}) => {
    const size = query.size ?? 5;
    const needle = query.search?.trim().toLowerCase();
    const filtered = activities.filter((activity) =>
      (!needle || activity.title.toLowerCase().includes(needle) || (activity.reference ?? "").toLowerCase().includes(needle)) &&
      (!query.statuses?.length || query.statuses.includes(activity.status)) &&
      (!query.currency || activity.primaryAmount.currency === query.currency || activity.secondaryAmount?.currency === query.currency));
    const start = query.cursor ? Number(query.cursor) : 0;
    const items = filtered.slice(start, start + size);
    return delay({ items, nextCursor: start + size < filtered.length ? String(start + size) : null });
  },
  getActivity: async (id) => delay(activities.find((activity) => activity.id === id) ?? notFound("Transaction")),
  getRecipients: (search) => {
    const needle = search?.trim().toLowerCase();
    return delay(recipients.filter((recipient) => !needle || recipient.name.toLowerCase().includes(needle)));
  },
  getRecipient: async (id) => delay(recipients.find((recipient) => recipient.id === id) ?? notFound("Recipient")),
  createQuote: async (request) => delay(buildQuote(request), 350),
  createTransfer: async (request: TransferRequest) => {
    const quote = quotes.get(request.quoteId) ?? notFound("Quote");
    if (Date.parse(quote.expiresAt) <= Date.now()) throw new ApiError("This quote has expired. Get a new quote.", 410);
    const recipient = recipients.find((item) => item.id === request.recipientId) ?? notFound("Recipient");
    const id = nextId("trf");
    const createdAt = new Date().toISOString();
    const reference = request.reference?.trim() || null;
    const sourceAmount = { amount: quote.sourceAmount, currency: quote.sourceCurrency };
    const targetAmount = { amount: quote.targetAmount, currency: quote.targetCurrency };
    activities = [{
      id, type: "TRANSFER", direction: "OUT", title: recipient.name, status: "AWAITING_PAYMENT",
      primaryAmount: sourceAmount, secondaryAmount: targetAmount, reference, createdAt,
    }, ...activities];
    const transfer: Transfer = {
      id, status: "AWAITING_PAYMENT", recipientId: recipient.id, quoteId: quote.id,
      reference, sourceAmount, targetAmount, createdAt,
    };
    return delay(transfer, 500);
  },
  cancelTransfer: async (id) => {
    const found = activities.find((activity) => activity.id === id) ?? notFound("Transfer");
    if (found.status !== "AWAITING_PAYMENT") throw new ApiError("This transfer can no longer be cancelled.", 409);
    const cancelled: Activity = { ...found, status: "CANCELLED" };
    activities = activities.map((activity) => (activity.id === id ? cancelled : activity));
    return delay(cancelled, 400);
  },
  // Add recipient (feature/recipients). Implemented at the end of this file.
  getRecipientRequirements: async (currency) => delay(requirementsFor(currency)),
  checkRecipientName: async (request) => delay(checkName(request), 400),
  createRecipient: async (request) => delay(addRecipient(request), 400),
  // Auth: implemented in the block at the end of this file.
  login: (request) => mockLogin(request),
  completeChallenge: (request) => mockCompleteChallenge(request),
  resendChallenge: (request) => mockResendChallenge(request),
  register: (request) => mockRegister(request),
  logout: () => mockLogout(),
  // Brand app (feature/brand-app): implemented in the block at the end of this file.
  getBalanceSummary: async () => delay(balanceSummary()),
};

/* ------------------------------------------------------------------------------------
 * Add recipient (feature/recipients). Kept as one block at the end of the file.
 * Bank names, examples and account formats below are invented for the demo.
 * ---------------------------------------------------------------------------------- */

const MOCK_BANKS = [
  { value: "sample-bank", label: "Sample Bank" },
  { value: "test-bank", label: "Test Bank" },
  { value: "demo-microfinance", label: "Demo Microfinance Bank" },
  { value: "placeholder-trust", label: "Placeholder Trust Bank" },
];

/** Only GBP has a name check, as for UK payees (Confirmation of Payee). */
const REQUIREMENTS: Record<string, RecipientRequirements> = {
  GBP: { currency: "GBP", nameCheck: true, fields: [
    { key: "sortCode", label: "Sort code", type: "text", required: true, minLength: 6, maxLength: 6, pattern: "\\d{6}", example: "000000", helpText: "6 digits, without dashes.", inputMode: "numeric" },
    { key: "accountNumber", label: "Account number", type: "text", required: true, minLength: 8, maxLength: 8, pattern: "\\d{8}", example: "00000000", helpText: "8 digits.", inputMode: "numeric" },
  ] },
  EUR: { currency: "EUR", nameCheck: false, fields: [
    { key: "iban", label: "IBAN", type: "text", required: true, minLength: 15, maxLength: 34, pattern: "[A-Z]{2}\\d{2}[A-Z0-9]{11,30}", example: "XX00TEST0000000000", helpText: "Capital letters and numbers, without spaces.", inputMode: "text" },
  ] },
  USD: { currency: "USD", nameCheck: false, fields: [
    { key: "routingNumber", label: "Routing number", type: "text", required: true, minLength: 9, maxLength: 9, pattern: "\\d{9}", example: "000000000", helpText: "9 digits.", inputMode: "numeric" },
    { key: "accountNumber", label: "Account number", type: "text", required: true, minLength: 4, maxLength: 17, pattern: "\\d{4,17}", example: "000000000000", helpText: "4 to 17 digits.", inputMode: "numeric" },
  ] },
  NGN: { currency: "NGN", nameCheck: false, fields: [
    { key: "bankCode", label: "Bank", type: "select", required: true, options: MOCK_BANKS },
    { key: "accountNumber", label: "Account number", type: "text", required: true, minLength: 10, maxLength: 10, pattern: "\\d{10}", example: "0000000000", helpText: "10 digits.", inputMode: "numeric" },
  ] },
};

function requirementsFor(currency: string): RecipientRequirements {
  const requirements = REQUIREMENTS[currency];
  if (!requirements) throw new ApiError("Recipients in that currency are not supported.", 422);
  return requirements;
}

/** Validates the way a real backend would, with the same rules it publishes. Returns trimmed values. */
function validRecipient(request: RecipientRequest): RecipientRequest {
  const { fields } = requirementsFor(request.currency);
  const name = request.name.trim();
  if (!name) throw new ApiError("The account holder's name is missing.", 422);
  const broken = fields.find((field) => checkField(field, request.details[field.key]));
  if (broken) throw new ApiError(`${broken.label} is not valid.`, 422);
  return { name, currency: request.currency, details: cleanValues(fields, request.details) };
}

/**
 * Only offered where the requirements say `nameCheck: true` (GBP); otherwise 422.
 * Name check rules, on the name in any letter case, first match wins:
 *   contains "close"   -> CLOSE_MATCH, suggesting the name with "close" replaced by "Clara"
 *   contains "wrong"   -> NO_MATCH
 *   contains "offline" -> UNAVAILABLE
 *   anything else      -> MATCH
 */
function checkName(request: RecipientRequest): NameCheck {
  if (!requirementsFor(request.currency).nameCheck) throw new ApiError("Name checks are not offered for that currency.", 422);
  const { name } = validRecipient(request);
  if (/close/i.test(name)) return { status: "CLOSE_MATCH", suggestedName: name.replace(/close/gi, "Clara") };
  if (/wrong/i.test(name)) return { status: "NO_MATCH" };
  if (/offline/i.test(name)) return { status: "UNAVAILABLE" };
  return { status: "MATCH" };
}

const MOCK_COUNTRY: Record<string, string> = { GBP: "GB", EUR: "DE", USD: "US", NGN: "NG" };

function addRecipient(request: RecipientRequest): Recipient {
  const { name, currency, details } = validRecipient(request);
  const account = details.accountNumber ?? details.iban ?? "";
  const recipient: Recipient = {
    id: nextId("rcp"),
    name,
    currency,
    country: MOCK_COUNTRY[currency] ?? "GB",
    bankName: MOCK_BANKS.find((bank) => bank.value === details.bankCode)?.label ?? "Sample Bank",
    accountEnding: account.slice(-4),
  };
  // Newest first, so it is easy to find in the list.
  recipients.unshift(recipient);
  return recipient;
}

/* ------------------------------------------------------------------------------------
 * Auth mock
 *
 * Stands in for the backend's session cookie with one boolean flag in sessionStorage.
 * No token, password or personal data is stored. The default is signed out. Outside a
 * browser (unit tests in Node) there is no sessionStorage, so the flag lives in memory
 * and starts signed in, which keeps the data endpoints usable there.
 * Only `getSession` checks the flag; the screens are kept behind it by the session gate.
 *
 * Lockout: wrong passwords and wrong codes count together per account (email). The fifth
 * in a row locks that account for 15 minutes; while locked even the right password is
 * refused with 423. A full sign-in resets the count. These counters are kept in memory,
 * so reloading the page resets them.
 * ---------------------------------------------------------------------------------- */
import { ChallengeRequest, LoginRequest, RegisterRequest, ResendChallengeRequest } from "./types";
import { AuthApiError, type AuthAuthenticated, type AuthChallenge, type AuthResult, type ChallengeMethod, type Session } from "./types";

/** sessionStorage key for the signed-in flag. The value is "1" or the key is absent. */
export const MOCK_SESSION_KEY = "remi.mock.signedIn";

/** Shown on the auth screens in mock mode only. Not real credentials. */
export const mockDemo = { password: "demo-password", code: "123456", maxFailedAttempts: 5, lockMinutes: 15, maxResends: 3 } as const;

const hasBrowser = () => typeof window !== "undefined";
let memorySignedIn = true;

type PendingChallenge = { email: string; method: ChallengeMethod; resends: number };
const pendingChallenges = new Map<string, PendingChallenge>();
type Attempts = { failures: number; lockedUntil: number | null };
const attemptsByAccount = new Map<string, Attempts>();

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
  return {
    user: { id: "usr_1", name: "Tola Sample", email: "sample.user@example.com" },
    profile: { id: "prf_1", type: "PERSONAL" },
    locale: "en-GB",
    features: {},
  };
}

function requireMockSession() {
  if (!mockSignedIn()) throw new ApiError("You are not logged in.", 401);
}

const accountKey = (email: string) => email.trim().toLowerCase();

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

function destinationHint(method: ChallengeMethod, email: string): string {
  if (method === "SMS") return "\u2022\u2022\u2022\u2022 \u2022\u2022\u2022 000";
  const [local = "", domain = ""] = email.trim().split("@");
  return `${local.slice(0, 1)}\u2022\u2022\u2022@${domain}`;
}

function challengeFor(challengeId: string, pending: PendingChallenge): AuthChallenge {
  return { status: "CHALLENGE", challengeId, method: pending.method, destinationHint: destinationHint(pending.method, pending.email) };
}

function authenticated(): AuthAuthenticated {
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
  const challengeId = nextId("chl");
  const pending: PendingChallenge = { email, method: "SMS", resends: 0 };
  pendingChallenges.set(challengeId, pending);
  return challengeFor(challengeId, pending);
}

async function mockCompleteChallenge(request: ChallengeRequest): Promise<AuthAuthenticated> {
  const parsed = ChallengeRequest.safeParse(request);
  if (!parsed.success) throw new ApiError("Enter the code.", 422);
  await delay(null, 400);
  const pending = pendingChallenges.get(parsed.data.challengeId);
  if (!pending) throw new ApiError("This login attempt has expired. Start again.", 404);
  ensureNotLocked(pending.email);
  if (parsed.data.code !== mockDemo.code) recordFailure(pending.email, "That code is not right.", 422);
  pendingChallenges.delete(parsed.data.challengeId);
  attemptsByAccount.delete(accountKey(pending.email));
  return authenticated();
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

/** Nothing is saved: any valid details are signed straight in as the sample user. */
async function mockRegister(request: RegisterRequest): Promise<AuthResult> {
  const parsed = RegisterRequest.safeParse(request);
  if (!parsed.success) throw new ApiError("Check your name, email address and password.", 422);
  await delay(null, 400);
  return authenticated();
}

/** Ends the session and drops pending challenges. Lock counters are kept, as a backend would. */
async function mockLogout(): Promise<void> {
  await delay(null, 200);
  pendingChallenges.clear();
  setMockSignedIn(false);
}

/* ------------------------------------------------------------------------------------
 * Brand app (feature/brand-app): total balance and quote expiry.
 * Kept as one block at the end of the file.
 * ---------------------------------------------------------------------------------- */
import type { BalanceSummary } from "./types";

/**
 * The mock adds the balances up in GBP at its own sample rates. A real backend does this
 * with its own rates; the frontend never converts between currencies.
 */
function balanceSummary(): BalanceSummary {
  const total = balances.reduce((sum, balance) => sum + balance.amount / (RATES[balance.currency] ?? 1), 0);
  return { total: { amount: round2(total), currency: "GBP" }, asOf: new Date().toISOString() };
}

/**
 * sessionStorage key for testing the "rate changed" state. Set it to a number of
 * milliseconds and quotes created while it is set expire after that long instead of
 * after 30 minutes. Read on every quote, so it can be set or removed at any time.
 */
export const MOCK_QUOTE_TTL_KEY = "remi.mock.quoteTtlMs";
const DEFAULT_QUOTE_TTL_MS = 30 * 60_000;

function quoteTtlMs(): number {
  if (typeof window === "undefined") return DEFAULT_QUOTE_TTL_MS;
  try {
    const value = Number(window.sessionStorage.getItem(MOCK_QUOTE_TTL_KEY));
    return Number.isFinite(value) && value > 0 ? value : DEFAULT_QUOTE_TTL_MS;
  } catch {
    return DEFAULT_QUOTE_TTL_MS;
  }
}

/**
 * A sample market: each quote for a currency pair that has expired moves the next quote's
 * rate for that pair down by 0.1%, so a new quote after an expired one has a new rate.
 * Quotes last 30 minutes by default, so ordinary use and the unit tests see the base rates.
 */
const MARKET_STEP = 0.999;
const marketMoves = new Map<string, number>();
const countedExpiries = new Set<string>();

function marketFactor(source: string, target: string): number {
  const pair = `${source}-${target}`;
  const now = Date.now();
  for (const quote of quotes.values()) {
    if (quote.sourceCurrency !== source || quote.targetCurrency !== target) continue;
    if (countedExpiries.has(quote.id) || Date.parse(quote.expiresAt) > now) continue;
    countedExpiries.add(quote.id);
    marketMoves.set(pair, (marketMoves.get(pair) ?? 0) + 1);
  }
  return MARKET_STEP ** (marketMoves.get(pair) ?? 0);
}
