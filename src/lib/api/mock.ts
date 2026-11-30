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
    accountDetails: [{ label: "Account holder", value: "Sample User" }, { label: "Sort code", value: "00-00-00" }, { label: "Account number", value: "00000000" }] },
  { id: "bal_eur", currency: "EUR", name: "Euro", amount: 312.4,
    accountDetails: [{ label: "Account holder", value: "Sample User" }, { label: "IBAN", value: "XX00 0000 0000 0000" }] },
  { id: "bal_usd", currency: "USD", name: "US dollar", amount: 75,
    accountDetails: [{ label: "Account holder", value: "Sample User" }, { label: "Account number", value: "000000000" }] },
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
  const rate = to / from;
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
    expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
  };
  quotes.set(quote.id, quote);
  return quote;
}

export const mockApi: RemiApi = {
  getSession: () => delay({
    user: { id: "usr_1", name: "Sample User", email: "sample.user@example.com" },
    profile: { id: "prf_1", type: "PERSONAL" as const },
    locale: "en-GB",
    features: {},
  }),
  getHomeLayout: () => delay({
    blocks: [
      { type: "BALANCES" as const, visible: true },
      { type: "TASKS" as const, visible: true },
      { type: "ACTIVITY" as const, visible: true },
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
