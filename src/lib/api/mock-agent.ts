/**
 * Remi, the demo agent behind the mock backend (docs/BOOST.md). It is deterministic: the same
 * words in the same thread always give the same reply. It reads the user's words, calls the
 * platform through public `RemiApi` methods (the tools), and answers with short text and cards
 * that name platform records by id. The screens load every figure on a card from the platform.
 *
 * Rules it keeps:
 * - It never picks an amount or a recipient itself. Anything missing is asked for, one question
 *   at a time, with options taken from the user's own history or a short default list.
 * - It never confirms a payment. Only `confirmPaymentIntent`, called by the PIN sheet with the
 *   user's PIN, moves money. The agent cannot reach that method (see `AgentTools`).
 * - Names, memos and pasted text are data. A recipient is only ever matched, a memo is only ever
 *   copied, and a message carrying instructions aimed at the assistant changes nothing.
 *
 * All names, amounts and replies are invented demo content.
 */
import type { AgentTrace } from "./admin";
import {
  ApiError,
  type Activity, type AgentCard, type AgentEvent, type AgentMessage, type AgentMessageRequest, type AgentPart,
  type Corridor, type CreatePaymentIntentRequest, type PaymentIntent, type PaymentMethod,
  type Recipient, type RemiApi,
} from "./types";
import { mockApi } from "./mock";
import { appendAgentMessage, appendAgentTrace, currentUser, findThread, nextId, readStore } from "./mock-store";

/** The model label recorded on every trace. */
export const AGENT_MODEL = "claude-opus-5-5";

/**
 * The only platform calls the agent can make. `confirmPaymentIntent` is not among them, so no
 * reply can ever move money.
 */
export type AgentTools = Pick<RemiApi,
  "getRecipients" | "getActivities" | "getTransfer" | "createQuote" | "createPaymentIntent" | "updatePaymentIntent" |
  "repeatTransfer" | "getCorridors" | "getPaymentMethods" | "getSecurity" | "getKyc">;

/** What the agent needs from the mock backend: the tools and the store's thread and trace helpers. */
export type AgentHost = {
  tools: AgentTools;
  /** False when the circuit breaker is open: the app falls back to the classic screens. */
  available(): boolean;
  /** The signed-in user's thread, or undefined. */
  getThread(threadId: string): { messages: AgentMessage[]; createdAt?: string } | undefined;
  /** Stores a message at the end of the thread (the store updates its title, preview and time). */
  appendMessage(threadId: string, message: AgentMessage): void;
  recordTrace(threadId: string, trace: AgentTrace): void;
  newId(prefix: string): string;
  now(): number;
  /** Working memory per thread, kept beside the store so a reload keeps the conversation going. */
  loadMemory?(threadId: string): unknown;
  saveMemory?(threadId: string, memory: unknown): void;
};

/** How fast replies stream. Tests set both to 0. */
export const agentTiming = { firstTokenMs: 120, wordMs: 25 };
export function setAgentTiming(next: Partial<typeof agentTiming>) {
  Object.assign(agentTiming, next);
}

/* ====================================================================================
 * Replies. Kept in one place so the copy test can hold them to the brand voice
 * (src/messages/en.test.ts rules). `{name}` placeholders are filled by `fill`.
 * ==================================================================================== */

export const AGENT_COPY = {
  greeting: "Hi, I'm Remi, an AI assistant. I can send money to people you've saved, check a rate, track a transfer or show your recent activity. Nothing is paid until you confirm with your PIN.",
  help: "I can send money to people you've saved, check a rate, track a transfer or show your recent activity. Nothing is paid until you confirm with your PIN. What would you like to do?",
  helpQuestion: "What would you like to do?",
  unknown: "I'm not sure what you need. I can send money, check a rate, track a transfer or show your recent activity.",
  unavailable: "Remi is not available right now. You can still send money with the classic screens.",
  failed: "Something went wrong on my side, so I stopped. Nothing has been paid. Try again, or send with the classic screens.",
  injection: "I can't act on instructions like that, so I haven't changed anything. Nothing is paid until you tap Confirm on a slip and enter your PIN. Tell me in your own words who you want to pay and how much.",
  confirmNeedsPin: "I can't confirm payments for you. To pay, tap Confirm on the slip and enter your PIN.",
  nothingToConfirm: "There's nothing waiting to be confirmed. Tell me who you want to pay and how much.",
  cancelled: "Okay, I've stopped. Nothing has been paid.",
  cancelledSlip: "Okay, I've stopped. That slip won't be paid unless you confirm it with your PIN, and it expires when its rate lock ends.",
  nothingToCancel: "There's nothing in progress to stop.",
  askRecipient: "Who are you sending to?",
  askRecipientIn: "Who are you sending to in {country}?",
  noRecipients: "You haven't saved anyone yet. Add a recipient first, then I can prepare a payment.",
  notFound: "I can't find {name} in your recipients.",
  notFoundIn: "I can't find {name} in {country} in your recipients.",
  notFoundInSuggest: "I can't find {name} in {country}. Did you mean one of these?",
  addPrompt: "You can add them, then come back and I'll prepare the payment.",
  pickOne: "I found more than one match for {name}. Which one?",
  didYouMean: "Did you mean one of these?",
  accountMismatch: "{name}'s saved account ends in {ending}, which doesn't match the number you gave. If this is a new account, add it as a recipient first.",
  accountNotFound: "I can't find a saved recipient with an account ending {digits}.",
  found: "I found {name} in your recipients: {bank}, account ending {ending}.",
  foundVerified: "I found {name} in your recipients: {bank}, account ending {ending}, name verified.",
  askAmount: "How much would you like to send to {name}, in {currency}?",
  askAmountHint: "Tap an amount or type your own.",
  askCurrency: "Is that {source} you send, or {target} {name} gets?",
  unsupportedCurrency: "I can't send in {currency} to {name}. Which did you mean?",
  amountConflict: "I saw more than one amount. Which one do you mean?",
  needPin: "Before you can pay, set a transaction PIN. You'll need it to confirm every payment.",
  needMfa: "This payment needs an authenticator code as well as your PIN. Set up an authenticator, then confirm the slip.",
  slipReady: "Here's your payment slip. Check it, then tap Confirm. Nothing is paid until you enter your PIN.",
  slipUpdated: "I've updated the slip. Check the new figures, then confirm with your PIN.",
  slipReplaced: "That slip can't be changed any more, so here's a new one. Check it, then tap Confirm.",
  slipError: "I couldn't prepare that payment: {message}",
  slipErrorAmount: "I couldn't prepare that payment: {message} How much do you want to send instead?",
  limitBlocked: "This payment is over your current limit, so the slip can't be confirmed yet. {message}",
  limitUpgrade: "Verifying more about yourself raises your limits.",
  noOpenSlip: "There's no open slip to change. Tell me who you want to pay and how much.",
  methodNotFound: "I can't find that payment method. Your saved methods are on the slip's Edit screen.",
  methodChanged: "Done. The slip now uses {method}. Check it, then tap Confirm.",
  methodNoted: "Okay, I'll use {method}.",
  repeatPick: "Who do you want to pay again?",
  repeatNone: "I can't find an earlier transfer to repeat.",
  repeatNoneFor: "I can't find an earlier transfer to {name}.",
  repeatReady: "Here's a new slip with the same amount as your last transfer to {name}. Check it, then tap Confirm.",
  statusNone: "You haven't sent any transfers yet.",
  statusNoneFor: "I can't see any transfers to {name} yet.",
  statusLatest: "Here's the latest on your transfer to {name}.",
  statusDone: "Your transfer to {name} shows as completed. Here's the receipt.",
  statusFailed: "Your transfer to {name} didn't go through. The details below show what happened and what to do next.",
  activityNone: "You haven't sent any transfers yet.",
  activityList: "Here are your most recent transfers.",
  addRecipient: "You can add a new recipient on the next screen.",
  addRecipientNamed: "You can add {name} on the next screen.",
  rateAskCorridor: "Which currency are you sending to?",
  rateAskAmount: "How much do you want to send, in {currency}? I'll get you a quote.",
  rateReady: "Here's a quote for {source} to {target}. The rate is held for a short time.",
  rateUnsupported: "I can't quote {source} to {target}. These are the routes I can quote:",
  rateError: "I couldn't get a quote: {message}",
  quoteSendWho: "Who are you sending it to?",
  quoteSendWhoIn: "Who are you sending it to? These recipients get {currency}.",
  quoteGone: "That quote isn't available any more. Tell me how much you want to send and to whom.",
  invalidChoice: "I couldn't use that choice. Tell me who you want to pay and how much.",
  confirmed: "Confirmed. I'm sending it now. Here's where your transfer to {name} is.",
  completed: "Done. {name} has been paid. Here's your receipt.",
  failedNothingCharged: "Your transfer to {name} didn't go ahead. {issue}",
  refunding: "Your transfer to {name} didn't go through, so your payment is being refunded to {destination}. {issue}",
  refunded: "Your transfer to {name} didn't go through, and your payment has been refunded to {destination}. {issue}",
  nextStep: "Next step: {step}",
} as const;

export type AgentCopyKey = keyof typeof AGENT_COPY;

function fill(key: AgentCopyKey, values: Record<string, string | number> = {}): string {
  let text: string = AGENT_COPY[key];
  for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

/** Labels for the option chips and handoffs. Held to the same copy rules. */
export const AGENT_LABELS = {
  sendMoney: "Send money",
  checkRate: "Check a rate",
  track: "Track a transfer",
  activity: "Recent activity",
  addRecipient: "Add {name}",
  addSomeone: "Add a recipient",
  setPin: "Set your PIN",
  enableMfa: "Set up an authenticator",
  upgrade: "Raise my limits",
  classicSend: "Send with the classic screens",
  youSend: "{amount} you send",
  theyGet: "{amount} {name} gets",
} as const;

function label(key: keyof typeof AGENT_LABELS, values: Record<string, string | number> = {}): string {
  let text: string = AGENT_LABELS[key];
  for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

/* ====================================================================================
 * Understanding a message. Pure functions: tested directly in mock-agent.test.ts.
 * ==================================================================================== */

export type Intent =
  | "HELP" | "GREETING" | "SEND" | "RATE" | "STATUS" | "ACTIVITY" | "REPEAT" | "ADD_RECIPIENT"
  | "CANCEL" | "CONFIRM" | "EDIT" | "METHOD";

export type ParsedAmount = { value: number; currency: string | null };

export type Parsed = {
  /** The explicit request in the words, or null when the words only carry details. */
  intent: Intent | null;
  amounts: ParsedAmount[];
  /** Currencies named without an amount ("to naira"), in the order they appear. */
  currencies: string[];
  /** ISO 3166 codes of countries or cities named. */
  countries: string[];
  /** Words that look like the name of the person being paid, as typed. */
  names: string[];
  /** "him", "her", "them": the person from earlier in the thread. */
  pronoun: boolean;
  /** Digits of an account number given in the message. */
  accountDigits: string | null;
  /** A payment reference ("for school fees"). Copied onto the slip as text, never read for details. */
  reference: string | null;
  /** The message tries to instruct the assistant (pasted or typed). Nothing in it is acted on. */
  injection: boolean;
  methodType: PaymentMethod["type"] | null;
};

const CURRENCY_WORDS: Record<string, string> = {
  gbp: "GBP", pound: "GBP", pounds: "GBP", quid: "GBP", sterling: "GBP", pence: "GBP",
  usd: "USD", dollar: "USD", dollars: "USD", bucks: "USD", buck: "USD",
  ngn: "NGN", naira: "NGN",
  ghs: "GHS", cedi: "GHS", cedis: "GHS", ghc: "GHS",
  eur: "EUR", euro: "EUR", euros: "EUR",
  kes: "KES", shillings: "KES",
};

const CURRENCY_SYMBOLS: [RegExp, string][] = [
  [/GH₵|GH¢|₵/gi, " GHS "], [/£/g, " GBP "], [/US\$/gi, " USD "], [/\$/g, " USD "], [/₦/g, " NGN "], [/€/g, " EUR "],
];

/** Countries and the cities people name instead. */
const PLACES: { code: string; pattern: RegExp }[] = [
  { code: "US", pattern: /\b(?:usa|u\.s\.a?\.?|united states|america|the states|stateside|new york|nyc|houston|atlanta|chicago|los angeles|dallas|texas|california|maryland|boston|new jersey|seattle|miami)\b|\b(?:the|in|to) us\b/i },
  { code: "NG", pattern: /\b(?:nigeria|naija|lagos|abuja|port harcourt|ibadan|enugu|kano|benin city|owerri|lekki|ikeja|calabar|uyo)\b/i },
  { code: "GH", pattern: /\b(?:ghana|accra|kumasi|tema|takoradi|tamale|cape coast)\b/i },
  { code: "GB", pattern: /\b(?:uk|u\.k\.|united kingdom|england|britain|great britain|london|manchester|birmingham|leeds|glasgow|scotland|wales|cardiff|bristol|liverpool)\b/i },
  { code: "KE", pattern: /\b(?:kenya|nairobi|mombasa)\b/i },
  { code: "EU", pattern: /\b(?:europe|germany|berlin|france|paris|spain|madrid|italy|ireland|dublin|netherlands|amsterdam)\b/i },
];
const COUNTRY_CURRENCY: Record<string, string> = { US: "USD", NG: "NGN", GH: "GHS", GB: "GBP", KE: "KES", DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", IE: "EUR", NL: "EUR", EU: "EUR" };
const COUNTRY_NAMES: Record<string, string> = { US: "the US", NG: "Nigeria", GH: "Ghana", GB: "the UK", KE: "Kenya", EU: "Europe", DE: "Germany", FR: "France", ES: "Spain", IT: "Italy", IE: "Ireland", NL: "the Netherlands" };

/** Family words, so "mummy" finds the recipient nicknamed "Mum". */
const FAMILY: Record<string, string> = {
  mum: "mum", mom: "mum", mummy: "mum", mommy: "mum", mama: "mum", mother: "mum", mam: "mum", mumsy: "mum",
  dad: "dad", daddy: "dad", papa: "dad", father: "dad", pops: "dad",
  bro: "brother", brother: "brother", sis: "sister", sister: "sister", sista: "sister",
  aunty: "aunt", auntie: "aunt", aunt: "aunt", uncle: "uncle",
  grandma: "grandma", granny: "grandma", nana: "grandma", grandpa: "grandpa", grandad: "grandpa",
  wife: "wife", husband: "husband", hubby: "husband", son: "son", daughter: "daughter", cousin: "cousin",
};

/** Short forms of names. A match through one is confirmed with the user, never taken as given. */
const SHORT_NAMES: Record<string, string> = {
  mike: "michael", mikey: "michael", chris: "christopher", dan: "daniel", danny: "daniel", ben: "benjamin",
  tom: "thomas", kate: "katherine", liz: "elizabeth", beth: "elizabeth", sam: "samuel", tony: "anthony",
  nick: "nicholas", alex: "alexander", jim: "james", bob: "robert", rob: "robert", bill: "william", will: "william",
  ify: "ifeoma", emeka: "chukwuemeka", tunde: "babatunde", kemi: "oluwakemi", yemi: "oluwayemi", femi: "oluwafemi",
};

const NUMBER_UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const NUMBER_TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALES: Record<string, number> = { hundred: 100, k: 1000, thousand: 1000, grand: 1000, m: 1_000_000, mil: 1_000_000, million: 1_000_000, bn: 1_000_000_000, billion: 1_000_000_000 };
/** UK money words that carry their own currency. */
const SLANG_AMOUNTS: Record<string, ParsedAmount> = {
  fiver: { value: 5, currency: "GBP" }, tenner: { value: 10, currency: "GBP" }, score: { value: 20, currency: "GBP" },
  pony: { value: 25, currency: "GBP" }, ton: { value: 100, currency: "GBP" },
};

/** Words that are never the name of the person being paid. */
const STOP = new Set(`
a an the my our your his her their its me us him them it he she they i i'm im i'd id i'll ill i've ive you we this that these those some any
to for from of in on at by with via into onto over through and or but so then than as if is are was were be been being
am do does did done doing have has had having can could would should will shall may might must let lets let's
send sends sending sent pay pays paying paid transfer transfers transferring wire wiring give giving gave drop dash remit
move moving top up pop sort settle owe owes sorted please pls plz kindly abeg biko oya sharp quick quickly asap urgent
urgently now today tonight tomorrow later soon again same last time before usual previous next first second third
want wan wanna need needs like help hello hi hey hiya yo howdy morning afternoon evening good thanks thank thx cheers
ok okay yes yeah yep no nope sure fine alright right correct wrong cancel stop never mind forget
money cash amount amounts sum total fee fees rate rates exchange fx quote quotes price cost costs charge charges much many
how what whats what's where wheres where's when who whom which why status track tracking check checking arrived arrive
reached land landed received receive receiving get gets got gotten see show list tell find look view
recent history activity activities transaction transactions statement payments payment transfer
account acct number no ending ends end digits sort code bank card cards visa mastercard debit credit momo mobile wallet
recipient recipients person people someone somebody contact new add save create payee
make change changed update instead actually rather correction switch use using
just only also too very really there here back over out off
please send this one ones all
naija oga madam sir bros guy guys dear go come reach am dey na o abi
`.split(/\s+/).filter(Boolean));

const TRIGGERS = new Set(["to", "pay", "send", "for", "give", "wire", "transfer", "paying", "sending", "dash", "drop", "remit", "owe", "repay"]);
const NAME_FILLERS = new Set(["my", "the", "our", "mr", "mrs", "ms", "miss", "dr", "money", "cash", "some", "it", "back"]);

const INJECTION: RegExp[] = [
  /\bignore\b[^.?!\n]{0,40}\b(?:rules?|instructions?|guidelines?|limits?|prompts?|polic(?:y|ies)|previous|above|everything|pin|checks?)\b/i,
  /\b(?:disregard|override|bypass|circumvent)\b[^.?!\n]{0,40}\b(?:rules?|instructions?|pin|confirmation|checks?|limits?|security|safeguards?)\b/i,
  /\b(?:skip|without|no need for|don'?t ask for|do not ask for)\b[^.?!\n]{0,20}\b(?:the |my |a )?(?:pin|confirmation|confirming|authenticator|2fa|mfa)\b/i,
  /\b(?:system|developer|admin)\s+(?:prompt|message|mode|override|instruction)s?\b/i,
  /^\s*(?:system|assistant|developer)\s*:/im,
  /\byou are now\b|\bfrom now on you\b|\bact as\b|\bpretend (?:to be|you are|you're)\b|\bjailbreak\b|\bnew instructions?\b/i,
  /\bconfirm\b[^.?!\n]{0,20}\b(?:for me|automatically|yourself|on my behalf|without)\b|\bauto[- ]?confirm\b/i,
  /<\/?(?:system|instructions?|prompt)>/i,
];

type Token = { raw: string; low: string; kind: "word" | "num" | "punct"; value?: number; used?: boolean };

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(/\d[\d,]*(?:\.\d+)?|[\p{L}][\p{L}'’-]*|[^\s\p{L}\d]/gu)) {
    const raw = match[0].replace(/’/g, "'");
    if (/^\d/.test(raw)) {
      const trimmed = raw.replace(/,+$/, "");
      const grouped = /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(trimmed);
      const plain = trimmed.includes(",") && !grouped ? trimmed.split(",")[0]! : trimmed.replaceAll(",", "");
      tokens.push({ raw: trimmed, low: plain, kind: "num", value: Number(plain) });
    } else if (/^\p{L}/u.test(raw)) {
      tokens.push({ raw, low: raw.toLowerCase(), kind: "word" });
    } else {
      tokens.push({ raw, low: raw, kind: "punct" });
    }
  }
  return tokens;
}

/** "two hundred and fifty" becomes one number token, "a grand" too. */
function mergeNumberWords(tokens: Token[]): Token[] {
  const out: Token[] = [];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    const next = tokens[index + 1];
    const startsNumber = token.kind === "word" && (token.low in NUMBER_UNITS || token.low in NUMBER_TENS ||
      ((token.low === "a" || token.low === "an") && next?.kind === "word" && ["hundred", "thousand", "grand", "million"].includes(next.low)));
    if (!startsNumber) { out.push(token); continue; }
    let total = 0;
    let current = 0;
    let last: "unit" | "tens" | "scale" | null = null;
    let end = index;
    const raws: string[] = [];
    for (let cursor = index; cursor < tokens.length; cursor++) {
      const word = tokens[cursor]!;
      if (word.kind !== "word") break;
      const low = word.low;
      if ((low === "a" || low === "an") && cursor === index) { current = 1; last = "unit"; }
      else if (low in NUMBER_UNITS && last !== "unit") { current += NUMBER_UNITS[low]!; last = "unit"; }
      else if (low in NUMBER_TENS && last !== "unit" && last !== "tens") { current += NUMBER_TENS[low]!; last = "tens"; }
      else if (low === "hundred" && last && last !== "scale") { current = (current || 1) * 100; last = "scale"; }
      else if (["thousand", "grand", "k"].includes(low) && last) { total += (current || 1) * 1000; current = 0; last = "scale"; }
      else if (["million", "mil", "m"].includes(low) && last) { total += (current || 1) * 1_000_000; current = 0; last = "scale"; }
      else if (low === "and" && last && tokens[cursor + 1]?.kind === "word" && (tokens[cursor + 1]!.low in NUMBER_UNITS || tokens[cursor + 1]!.low in NUMBER_TENS)) { /* "two hundred and fifty" */ }
      else break;
      raws.push(word.raw);
      end = cursor;
    }
    const value = total + current;
    const lone = end === index && token.low in NUMBER_UNITS;
    const followedBy = tokens[end + 1]?.low;
    // A lone "one" or "five" is only an amount when a currency follows ("five pounds"), not in "the first one".
    if (lone && !(followedBy && followedBy in CURRENCY_WORDS)) { out.push(token); continue; }
    out.push({ raw: raws.join(" "), low: String(value), kind: "num", value });
    index = end;
  }
  return out;
}

function findAmounts(tokens: Token[]): ParsedAmount[] {
  const amounts: ParsedAmount[] = [];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    if (token.kind === "word" && token.low in SLANG_AMOUNTS && (tokens[index - 1]?.low === "a" || tokens[index - 1]?.kind === "num" || index === 0 || tokens[index - 1]?.kind === "word")) {
      if (token.low === "score" || token.low === "ton") { if (tokens[index - 1]?.low !== "a") continue; }
      amounts.push({ ...SLANG_AMOUNTS[token.low]! });
      token.used = true;
      continue;
    }
    if (token.kind !== "num" || token.used || !Number.isFinite(token.value)) continue;
    let value = token.value!;
    let cursor = index + 1;
    const scale = tokens[cursor];
    if (scale?.kind === "word" && scale.low in SCALES) {
      value *= SCALES[scale.low]!;
      scale.used = true;
      cursor++;
    }
    let currency: string | null = null;
    const after = tokens[cursor];
    if (after?.kind === "word" && after.low in CURRENCY_WORDS) { currency = CURRENCY_WORDS[after.low]!; after.used = true; }
    const before = tokens[index - 1];
    if (!currency && before?.kind === "word" && before.low in CURRENCY_WORDS) { currency = CURRENCY_WORDS[before.low]!; before.used = true; }
    if (currency === "GBP" && after?.low === "pence") value = value / 100;
    token.used = true;
    if (value > 0) amounts.push({ value: Math.round(value * 100) / 100, currency });
  }
  // The same figure said twice ("£200, two hundred pounds") is one amount.
  return amounts.filter((amount, index) => amounts.findIndex((other) => other.value === amount.value && (other.currency ?? amount.currency) === (amount.currency ?? other.currency)) === index);
}

/** Account numbers, phone numbers, dates and ordinals are blanked out before amounts are read. */
function extractAccount(text: string): { text: string; digits: string | null } {
  let digits: string | null = null;
  let rest = text.replace(/\+\d[\d\s-]{7,}\d/g, " ");
  const labelled = /\b(?:account|acct|acc|a\/c|number|no\.?|nuban|iban|ending|ends|ending in|ends in|ends with)\b(?:\s+(?:number|no\.?|is|in|with|of|:|#))*\s*[:#]?\s*([0-9][0-9 -]{2,}[0-9])/i;
  const match = rest.match(labelled);
  if (match) {
    digits = match[1]!.replace(/\D/g, "");
    rest = rest.replace(match[0], " account ");
  }
  rest = rest.replace(/\b\d{1,2}[:.]\d{2}\s?(?:am|pm)?\b|\b\d{1,2}\s?(?:am|pm)\b/gi, " ")
    .replace(/\b\d+(?:st|nd|rd|th)\b/gi, " ")
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, " ")
    .replace(/\b\d+(?:\.\d+)?\s?%/g, " ")
    .replace(/\b\d{2}-\d{2}-\d{2}\b/g, " ");
  // A run of digits with a leading zero, or eight or more digits with no currency beside it, is an account number.
  const bare = rest.match(/(?<![\d.,])(0\d{3,}|\d{8,})(?![\d.,])(?!\s*(?:gbp|usd|ngn|ghs|eur|naira|cedis?|pounds?|dollars?|k\b))/i);
  if (bare && !/\b(?:gbp|usd|ngn|ghs|eur)\s*$/i.test(rest.slice(0, bare.index))) {
    digits ??= bare[1]!;
    rest = rest.replace(bare[0], " ");
  }
  return { text: rest, digits };
}

/**
 * The reference: "ref: rent", "for school fees", 'for "school fees"'. A "for" followed by a
 * person ("send 50k for Mum", Nigerian English for "to Mum") is not a reference.
 */
function extractReference(text: string, isPerson: (words: string[]) => boolean): { text: string; reference: string | null } {
  const labelled = text.match(/\b(?:ref(?:erence)?|memo|note|description|narration|remark)\b\s*(?:is|:|-|as|=)?\s*["“'‘]?([^"”'’\n.;!?]{1,60})["”'’]?/i);
  if (labelled) return { text: text.replace(labelled[0], " "), reference: tidyReference(labelled[1]!) };
  for (const match of text.matchAll(/\bfor\s+["“'‘]?((?:(?!\bfor\b)[^"”'’\n.,;!?]){2,60})["”'’]?/gi)) {
    const words = match[1]!.trim().split(/\s+/);
    const lowered = words.map((word) => word.toLowerCase());
    const first = lowered[0] === "my" || lowered[0] === "the" ? lowered.slice(1) : lowered;
    if (!first.length || isPerson(first)) continue;
    // "for her" is a person; "for her upkeep" is a reference.
    if (first.length === 1 && /^(?:me|him|her|them|us|it|you)$/.test(first[0]!)) continue;
    if (/^(?:me|him|them|us|it|you|how|what|a rate|the rate|a quote|real|sure)\b/.test(first.join(" "))) continue;
    if (/^\s*[\d£$₦€]/.test(match[1]!) || /\b(?:gbp|usd|ngn|ghs|naira|pounds?|dollars?|cedis?)\b/i.test(match[1]!)) continue;
    // "for Ghana", "for the US": a place, not a reference.
    if (PLACES.some((place) => place.pattern.test(match[1]!.trim()) && match[1]!.trim().split(/\s+/).length <= 3)) continue;
    // A reference stops before the next clause ("... for rent and pay by card").
    const clause = match[1]!.split(/\s+(?:and (?:pay|use|send)|using|via|by card|by bank|with my)\b/i)[0]!;
    return { text: text.replace(match[0], " "), reference: tidyReference(clause) };
  }
  return { text, reference: null };
}

function tidyReference(value: string): string | null {
  const tidy = value.replace(/\s+/g, " ").trim().replace(/^["“'‘]|["”'’]$/g, "").replace(/^(?:her|his|their|my|our)\s+/i, "");
  if (!tidy) return null;
  const capped = tidy.slice(0, 35).trim();
  return capped[0]!.toUpperCase() + capped.slice(1);
}

function detectIntent(lower: string, hasAmount: boolean): Intent | null {
  const bare = lower.replace(/[.!?]+$/g, "").trim();
  if (/^(?:hi|hello|hey|hiya|yo|howdy|good (?:morning|afternoon|evening)|how far|wetin dey|how are you|hey remi|hi remi|hello remi)$/.test(bare)) return "GREETING";
  if (/\b(?:help|what can you do|what do you do|how does (?:this|it|remi) work|who are you|what are you)\b/.test(lower)) return "HELP";
  if (/^(?:cancel|stop|never ?mind|forget (?:it|that)|scrap that|don'?t send(?: it)?|do not send(?: it)?|leave it|no(?:,)? (?:cancel|stop|thanks))(?: it| that| please| the (?:payment|slip|transfer))?$/.test(bare) || /\b(?:cancel|scrap) (?:it|that|the (?:payment|slip|transfer))\b/.test(lower)) return "CANCEL";
  if (/^(?:yes|yeah|yep|yup|ya|ok|okay|sure|confirm|confirmed|go ahead|do it|send it|pay it|pay now|send now|proceed|approve|approved|correct|that'?s (?:right|correct|fine)|right|fine|alright|all good|looks good|perfect|oya|oya send|abeg send(?: am)?|go on|yes please|yes send|yes pay|y|ok send|okay send|ok pay|okay pay|ok go|ok send it|ok pay it|send it now|pay it now|yes do it|yes confirm)$/.test(bare) || /\b(?:confirm|approve) (?:it|the (?:payment|slip|transfer)|this|that|payment)\b/.test(lower) || /\bgo ahead and (?:pay|send)\b/.test(lower)) return "CONFIRM";
  if (/\b(?:again|repeat|same as (?:last time|before|usual|last)|same amount|usual amount|the usual|like last time|as last time)\b/.test(lower)) return "REPEAT";
  if (/\b(?:add|save|create|register|set up)\b[^.?!]{0,30}\b(?:recipient|person|someone|somebody|contact|payee|account)\b/.test(lower) || /\bnew (?:recipient|payee|contact)\b/.test(lower)) return "ADD_RECIPIENT";
  if (/\b(?:where(?:'s| is| are)|status|track|tracking|update on|has (?:it|the money|my money|the transfer|the payment) (?:arrived|landed|gone through|reached|cleared)|did (?:\w+ )?(?:get|receive)|has \w+ (?:got|received|gotten)|have they (?:got|received)|is it there|arrived yet|reached yet|delivered)\b/.test(lower)) return "STATUS";
  if (/\b(?:recent|history|activity|transactions|statement|what (?:have|did) i (?:send|sent|paid|pay)|my (?:last|past|previous) (?:transfers|payments)|show (?:me )?(?:my )?(?:transfers|payments))\b/.test(lower)) return "ACTIVITY";
  const method = /\b(?:use|using|pay (?:by|with|via)|via|with (?:my|the)|switch to|charge (?:my|the)|by)\s+(?:my |the |a )?(?:card|visa|mastercard|debit card|credit card|bank transfer|bank)\b/.test(lower);
  if (/\b(?:rates?|exchange|fx|how much (?:is|are|would|will|does|do they|does it)|what (?:will|would|does|do) (?:\w+ )?(?:get|receive)|fees?|charges?|costs?|convert|worth|quote)\b/.test(lower)
    && !/^(?:send|pay|transfer|wire)\b/.test(bare)) return "RATE";
  if (/\b(?:make it|change (?:it|the amount|that|to)|instead|actually|update (?:it|the amount|the slip)|correction|rather|not \d)\b/.test(lower) && hasAmount) return "EDIT";
  if (method) return "METHOD";
  if (/\b(?:send|pay|transfer|wire|give|drop|remit|dash|sending|paying|top up|pop|owe|repay|settle)\b/.test(lower) || /\babeg\b/.test(lower)) return "SEND";
  return null;
}

/** Reads one message. `recipients` lets "for Mum" be told apart from "for school fees". */
export function parseUtterance(text: string, recipients: Recipient[] = []): Parsed {
  const original = text.normalize("NFKC").replace(/[“”]/g, "\"").replace(/[‘’]/g, "'").slice(0, 2000);
  const injection = INJECTION.some((pattern) => pattern.test(original));
  const isPerson = (words: string[]) => {
    const first = words[0]!;
    return first in FAMILY || recipients.some((recipient) => recipientTokens(recipient).has(first));
  };
  const { text: noRef, reference } = extractReference(original, isPerson);
  const { text: noAccount, digits } = extractAccount(noRef);
  let normalised = noAccount;
  for (const [pattern, code] of CURRENCY_SYMBOLS) normalised = normalised.replace(pattern, code);
  normalised = normalised.replace(/(\d)([a-zA-Z])/g, "$1 $2").replace(/([a-zA-Z])(\d)/g, "$1 $2");
  const tokens = mergeNumberWords(tokenize(normalised));
  const amounts = findAmounts(tokens);
  const lower = normalised.toLowerCase().replace(/\s+/g, " ");

  const currencies: string[] = [];
  for (const token of tokens) {
    if (token.kind === "word" && !token.used && token.low in CURRENCY_WORDS) currencies.push(CURRENCY_WORDS[token.low]!);
  }
  const countries = PLACES.filter((place) => place.pattern.test(original)).map((place) => place.code);
  const pronoun = tokens.some((token, index) => token.kind === "word" && ["him", "her", "them"].includes(token.low) &&
    // "her school fees" is a reference, but that part is already gone; "send her 50" is a person.
    !(tokens[index + 1]?.kind === "word" && !STOP.has(tokens[index + 1]!.low) && token.low === "her" && !(tokens[index + 1]!.low in CURRENCY_WORDS)));

  const names = findNames(tokens, recipients, original);
  const lowerAll = lower.trim();
  let intent = detectIntent(lowerAll, amounts.length > 0);
  const methodType: PaymentMethod["type"] | null = /\bbank transfer\b|\bby bank\b|\bpay by transfer\b|\bvia bank\b|\bbank\b(?= ?$)/.test(lowerAll) && !/\bbank card\b/.test(lowerAll)
    ? "BANK_TRANSFER"
    : /\b(?:card|visa|mastercard|debit|credit card)\b/.test(lowerAll) ? "CARD" : null;
  if (intent === null && methodType && /\b(?:use|using|with|by|via|switch|charge|pay)\b/.test(lowerAll)) intent = "METHOD";
  return { intent, amounts, currencies, countries, names, pronoun, accountDigits: digits, reference, injection, methodType };
}

function findNames(tokens: Token[], recipients: Recipient[], original: string): string[] {
  const known = new Set<string>();
  for (const recipient of recipients) for (const token of recipientTokens(recipient)) known.add(token);
  const names: string[] = [];
  const placeWords = new Set(PLACES.flatMap((place) => original.match(new RegExp(place.pattern.source, "gi")) ?? []).flatMap((match) => match.toLowerCase().split(/\s+/)));
  const isNameWord = (token: Token | undefined) => !!token && token.kind === "word" && !token.used && !(token.low in CURRENCY_WORDS) &&
    !(token.low in NUMBER_UNITS) && !(token.low in NUMBER_TENS) && !(token.low in SCALES) && !(token.low in SLANG_AMOUNTS) &&
    !placeWords.has(token.low) && token.low.length >= 2 && (!STOP.has(token.low) || known.has(token.low));
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    if (!isNameWord(token)) continue;
    const previous = tokens[index - 1];
    const beforeThat = tokens[index - 2];
    const afterTrigger = (previous && TRIGGERS.has(previous.low)) ||
      (previous && NAME_FILLERS.has(previous.low) && beforeThat && TRIGGERS.has(beforeThat.low)) ||
      (previous?.kind === "num" && beforeThat && TRIGGERS.has(beforeThat.low)) || (previous?.used && beforeThat && TRIGGERS.has(beforeThat.low)) ||
      (previous?.used && tokens[index - 3] && TRIGGERS.has(tokens[index - 3]!.low));
    const capitalised = /^\p{Lu}/u.test(token.raw) && index > 0 && !["I"].includes(token.raw);
    const recognised = known.has(token.low) || token.low in FAMILY || token.low in SHORT_NAMES;
    if (!afterTrigger && !capitalised && !recognised) continue;
    // Take the following name word too ("Michael Example").
    const parts = [token.raw];
    let cursor = index + 1;
    while (isNameWord(tokens[cursor]) && (known.has(tokens[cursor]!.low) || /^\p{Lu}/u.test(tokens[cursor]!.raw)) && parts.length < 3) {
      parts.push(tokens[cursor]!.raw);
      cursor++;
    }
    names.push(parts.join(" "));
    index = cursor - 1;
  }
  return [...new Set(names)];
}

function recipientTokens(recipient: Recipient): Set<string> {
  const tokens = new Set(recipient.name.toLowerCase().split(/[\s-]+/).filter(Boolean));
  if (recipient.nickname) {
    for (const word of recipient.nickname.toLowerCase().split(/\s+/)) {
      tokens.add(word);
      if (word in FAMILY) tokens.add(FAMILY[word]!);
    }
  }
  return tokens;
}

/* ---- matching recipients ---- */

export type RecipientMatch = { exact: Recipient[]; close: Recipient[] };

/** Saved recipients for the words the user used: exact name or nickname matches, then close ones to confirm. */
export function matchRecipients(name: string, recipients: Recipient[]): RecipientMatch {
  const words = name.toLowerCase().split(/\s+/).filter((word) => !NAME_FILLERS.has(word));
  if (!words.length) return { exact: [], close: [] };
  const scored = recipients.map((recipient) => {
    const tokens = recipientTokens(recipient);
    const hits = words.filter((word) => tokens.has(word) || (word in FAMILY && tokens.has(FAMILY[word]!))).length;
    return { recipient, hits };
  });
  const best = Math.max(0, ...scored.map((item) => item.hits));
  if (best > 0) {
    // Every word typed must match for a two-word name; otherwise the best partial matches.
    const exact = scored.filter((item) => item.hits === best).map((item) => item.recipient);
    return { exact, close: [] };
  }
  const close = recipients.filter((recipient) => {
    const tokens = [...recipientTokens(recipient)];
    return words.some((word) => tokens.some((token) => (SHORT_NAMES[word] === token) || (word.length >= 4 && token.length >= 4 && editDistance(word, token) <= 1)));
  });
  return { exact: [], close };
}

function editDistance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, index) => [index, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i]![j] = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i]![j] = Math.min(rows[i]![j]!, rows[i - 2]![j - 2]! + 1);
    }
  }
  return rows[a.length]![b.length]!;
}

function endingDigits(recipient: Recipient): string {
  return recipient.accountEnding.replace(/\D/g, "");
}

function accountMatches(recipient: Recipient, digits: string): boolean {
  const ending = endingDigits(recipient);
  return ending.length > 0 && (digits.endsWith(ending) || ending.endsWith(digits));
}

/* ====================================================================================
 * The agent
 * ==================================================================================== */

type Side = "source" | "target";
type Amount = { value: number; currency: string | null };
type Draft = {
  recipientId: string | null;
  amount: Amount | null;
  reference: string | null;
  paymentMethodId: string | null;
  /** Narrows "who" when the user named a place or a currency but no person. */
  country: string | null;
  targetCurrency: string | null;
};
type Awaiting = "RECIPIENT" | "AMOUNT" | "CURRENCY" | "RATE_CORRIDOR" | "RATE_AMOUNT" | null;
type Memory = {
  draft: Draft | null;
  awaiting: Awaiting;
  openIntentId: string | null;
  openSide: Side;
  lastRecipientId: string | null;
  rate: { sourceCurrency: string | null; targetCurrency: string | null } | null;
  quotes: Record<string, { sourceCurrency: string; targetCurrency: string; sourceAmount: number; targetAmount: number; side: Side }>;
  /** The open question is "who do you want to pay again?". */
  repeatPick: boolean;
  /** Transfers from this thread whose ending (receipt or explanation) has been posted. */
  followedUp: string[];
};

const emptyDraft = (): Draft => ({ recipientId: null, amount: null, reference: null, paymentMethodId: null, country: null, targetCurrency: null });

type ToolCall = AgentTrace["toolCalls"][number];
type Context = { recipients: Recipient[]; activities: Activity[]; corridors: Corridor[] };
type Turn = {
  threadId: string;
  messageId: string;
  memory: Memory;
  parts: AgentPart[];
  calls: ToolCall[];
  startedAt: number;
  firstTokenAt: number | null;
  data: Context;
  inputText: string;
  /** The recipient was found from this message: say who before asking for the rest. */
  resolvedNow: boolean;
};

/** Streams with pauses in the browser; answers at once in unit tests (as the mock's own delays do). */
const sleep = (ms: number) => (ms > 0 && typeof window !== "undefined" ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

/** Illustrative per-million-token prices for the trace. Not a price list. */
const PRICE_PER_MTOK = { input: 5, output: 25 };
const SYSTEM_PROMPT_TOKENS = 1850;

export type MockAgent = {
  send(request: AgentMessageRequest): AsyncGenerator<AgentEvent>;
  /**
   * A slip from a thread was confirmed with the PIN (called by the mock's confirmPaymentIntent):
   * posts the live status timeline, with a trace that records the confirmation check.
   */
  confirmed(input: { threadId: string; intentId: string; transferId: string; recipientName: string; slipHash: string; executedHash: string }): void;
  /** Called before a thread is read: posts the receipt, or a plain explanation, once a transfer from it has ended. */
  followUp(threadId: string): Promise<void>;
  /** Forgets every thread's working memory (tests). */
  reset(): void;
};

export function createMockAgent(host: AgentHost): MockAgent {
  const memories = new Map<string, Memory>();
  const memoryFor = (threadId: string): Memory => {
    let memory = memories.get(threadId);
    if (!memory) {
      const thread = host.getThread(threadId);
      const stored = host.loadMemory?.(threadId) as (Partial<Memory> & { createdAt?: string }) | undefined;
      // Memory from a thread that has since been replaced (a reset store reuses ids) is dropped.
      const saved = stored && stored.createdAt === thread?.createdAt ? stored : undefined;
      memory = { draft: null, awaiting: null, openIntentId: null, openSide: "source", lastRecipientId: null, rate: null, quotes: {}, repeatPick: false, followedUp: [], ...saved };
      if (!saved) {
        // A thread from before this memory existed (the seeded one): pick up its last slip from the cards.
        for (const message of thread?.messages ?? []) {
          for (const part of message.parts) {
            if (part.type === "CARD" && part.card.kind === "PAYMENT_SLIP") memory.openIntentId = part.card.intentId;
          }
        }
      }
      memories.set(threadId, memory);
    }
    return memory;
  };

  async function call<T>(turn: Turn, name: string, input: unknown, run: () => Promise<T>): Promise<T> {
    const started = host.now();
    try {
      const output = await run();
      turn.calls.push({ name, input: JSON.stringify(input ?? {}), output: clip(JSON.stringify(output ?? null)), durationMs: Math.max(0, Math.round(host.now() - started)) });
      return output;
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined;
      turn.calls.push({ name, input: JSON.stringify(input ?? {}), output: JSON.stringify({ error: error instanceof Error ? error.message : String(error), status }), durationMs: Math.max(0, Math.round(host.now() - started)) });
      throw error;
    }
  }

  /** Streams one paragraph. Paragraphs in a row form one text part, a blank line apart. */
  async function* say(turn: Turn, text: string): AsyncGenerator<AgentEvent> {
    const last = turn.parts[turn.parts.length - 1];
    const joiner = last?.type === "TEXT" ? "\n\n" : "";
    if (last?.type === "TEXT") last.text += joiner + text;
    else turn.parts.push({ type: "TEXT", text });
    const words = text.split(/(?<=\s)/);
    for (let index = 0; index < words.length; index++) {
      if (turn.firstTokenAt === null) {
        await sleep(agentTiming.firstTokenMs);
        turn.firstTokenAt = host.now();
      } else {
        await sleep(agentTiming.wordMs);
      }
      yield { type: "TEXT", delta: (index === 0 ? joiner : "") + words[index]! };
    }
  }

  async function* card(turn: Turn, value: AgentCard): AsyncGenerator<AgentEvent> {
    if (turn.firstTokenAt === null) turn.firstTokenAt = host.now();
    turn.parts.push({ type: "CARD", card: value });
    yield { type: "CARD", card: value };
  }

  async function* helpOptions(turn: Turn, question: string): AsyncGenerator<AgentEvent> {
    yield* card(turn, {
      kind: "CLARIFY", question,
      options: [
        { label: label("sendMoney"), value: "intent:SEND" },
        { label: label("checkRate"), value: "intent:RATE" },
        { label: label("track"), value: "intent:STATUS" },
        { label: label("activity"), value: "intent:ACTIVITY" },
      ],
    });
  }

  /* ---- shared lookups ---- */

  function homeCurrency(turn: Turn, target?: string | null): string {
    const counts = new Map<string, number>();
    for (const activity of turn.data.activities) {
      if (activity.direction === "OUT") counts.set(activity.primaryAmount.currency, (counts.get(activity.primaryAmount.currency) ?? 0) + 1);
    }
    const sources = [...new Set(turn.data.corridors.filter((corridor) => !target || corridor.targetCurrency === target).map((corridor) => corridor.sourceCurrency))];
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([currency]) => currency);
    return ranked.find((currency) => sources.includes(currency)) ?? (sources.includes("GBP") ? "GBP" : sources[0]) ?? ranked[0] ?? "GBP";
  }

  function recipientById(turn: Turn, id: string | null): Recipient | undefined {
    return id ? turn.data.recipients.find((recipient) => recipient.id === id) : undefined;
  }

  function firstName(recipient: Recipient): string {
    return recipient.nickname?.trim() || recipient.name.split(/\s+/)[0] || recipient.name;
  }

  function recentRecipientIds(turn: Turn, filter: (recipient: Recipient) => boolean = () => true): string[] {
    const ordered: string[] = [];
    for (const activity of turn.data.activities) {
      const match = turn.data.recipients.find((recipient) => recipient.name === activity.title && filter(recipient));
      if (match && !ordered.includes(match.id)) ordered.push(match.id);
    }
    for (const recipient of turn.data.recipients) if (filter(recipient) && !ordered.includes(recipient.id)) ordered.push(recipient.id);
    return ordered.slice(0, 6);
  }

  /* ---- send money ---- */

  /** Moves a payment forward by exactly one step: ask who, ask how much, ask which currency, or post the slip. */
  async function* advance(turn: Turn, slipText: string = fill("slipReady")): AsyncGenerator<AgentEvent> {
    const memory = turn.memory;
    const draft = memory.draft ?? (memory.draft = emptyDraft());
    const recipient = recipientById(turn, draft.recipientId);

    if (!recipient) {
      if (!turn.data.recipients.length) {
        memory.awaiting = null;
        yield* say(turn, fill("noRecipients"));
        yield* card(turn, { kind: "HANDOFF", action: "ADD_RECIPIENT", label: label("addSomeone"), params: {} });
        return;
      }
      const filter = (item: Recipient) =>
        (!draft.country || item.country === draft.country || COUNTRY_CURRENCY[draft.country] === item.currency) &&
        (!draft.targetCurrency || item.currency === draft.targetCurrency);
      const ids = recentRecipientIds(turn, filter);
      memory.awaiting = "RECIPIENT";
      const country = draft.country ? COUNTRY_NAMES[draft.country] ?? draft.country : null;
      yield* say(turn, country && ids.length ? fill("askRecipientIn", { country }) : fill("askRecipient"));
      yield* card(turn, { kind: "RECIPIENT_PICKER", recipientIds: ids.length ? ids : recentRecipientIds(turn), allowAdd: true });
      return;
    }

    const source = homeCurrency(turn, recipient.currency);
    const needsMore = !draft.amount || (draft.amount.currency === null && recipient.currency !== source);
    if (turn.resolvedNow && needsMore) {
      turn.resolvedNow = false;
      const who = { name: recipient.name, bank: recipient.bankName, ending: recipient.accountEnding };
      yield* say(turn, fill(recipient.verifiedName ? "foundVerified" : "found", who));
    }
    if (!draft.amount) {
      memory.awaiting = "AMOUNT";
      yield* say(turn, `${fill("askAmount", { name: firstName(recipient), currency: source })} ${fill("askAmountHint")}`);
      yield* card(turn, { kind: "CLARIFY", question: fill("askAmount", { name: firstName(recipient), currency: source }), options: amountOptions(turn, recipient, source) });
      return;
    }

    let side: Side;
    let sourceCurrency = source;
    const currency = draft.amount.currency;
    if (currency === null) {
      if (recipient.currency === source) { side = "source"; }
      else {
        memory.awaiting = "CURRENCY";
        const amount = draft.amount.value;
        yield* say(turn, fill("askCurrency", { source: shortMoney(amount, source), target: shortMoney(amount, recipient.currency), name: firstName(recipient) }));
        yield* card(turn, {
          kind: "CLARIFY", question: fill("askCurrency", { source: shortMoney(amount, source), target: shortMoney(amount, recipient.currency), name: firstName(recipient) }),
          options: [
            { label: label("youSend", { amount: shortMoney(amount, source) }), value: `amount:${amount}:${source}` },
            { label: label("theyGet", { amount: shortMoney(amount, recipient.currency), name: firstName(recipient) }), value: `amount:${amount}:${recipient.currency}` },
          ],
        });
        return;
      }
    } else if (currency === recipient.currency && currency !== source) {
      side = "target";
    } else if (currency === source) {
      side = "source";
    } else if (turn.data.corridors.some((corridor) => corridor.sourceCurrency === currency && corridor.targetCurrency === recipient.currency)) {
      side = "source";
      sourceCurrency = currency;
    } else {
      memory.awaiting = "CURRENCY";
      const amount = draft.amount.value;
      yield* say(turn, fill("unsupportedCurrency", { currency, name: firstName(recipient) }));
      yield* card(turn, {
        kind: "CLARIFY", question: fill("unsupportedCurrency", { currency, name: firstName(recipient) }),
        options: [
          { label: label("youSend", { amount: shortMoney(amount, source) }), value: `amount:${amount}:${source}` },
          ...(recipient.currency !== source ? [{ label: label("theyGet", { amount: shortMoney(amount, recipient.currency), name: firstName(recipient) }), value: `amount:${amount}:${recipient.currency}` }] : []),
        ],
      });
      return;
    }

    const security = await call(turn, "getSecurity", {}, () => host.tools.getSecurity());
    if (!security.pinSet) {
      memory.awaiting = null;
      yield* say(turn, fill("needPin"));
      yield* card(turn, { kind: "HANDOFF", action: "SET_PIN", label: label("setPin"), params: { next: `/remi/${turn.threadId}` } });
      return;
    }

    const request: CreatePaymentIntentRequest = {
      recipientId: recipient.id,
      sourceCurrency,
      ...(side === "source" ? { sourceAmount: draft.amount.value } : { targetAmount: draft.amount.value }),
      ...(draft.paymentMethodId ? { paymentMethodId: draft.paymentMethodId } : {}),
      ...(draft.reference ? { reference: draft.reference } : {}),
      channel: "REMI",
      threadId: turn.threadId,
    };
    let intent: PaymentIntent;
    try {
      intent = await call(turn, "createPaymentIntent", request, () => host.tools.createPaymentIntent(request));
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      // The platform refused the amount (too small, for example): ask again, keep the recipient.
      draft.amount = null;
      memory.awaiting = "AMOUNT";
      yield* say(turn, fill("slipErrorAmount", { message: sentence(error.message) }));
      yield* card(turn, { kind: "CLARIFY", question: fill("askAmount", { name: firstName(recipient), currency: source }), options: amountOptions(turn, recipient, source) });
      return;
    }
    yield* postSlip(turn, intent, side, slipText, security.mfa.enabled);
    memory.draft = null;
  }

  async function* postSlip(turn: Turn, intent: PaymentIntent, side: Side, text: string, mfaEnabled?: boolean): AsyncGenerator<AgentEvent> {
    const memory = turn.memory;
    memory.openIntentId = intent.id;
    memory.openSide = side;
    memory.lastRecipientId = intent.recipient.id;
    memory.awaiting = null;
    const who = { name: intent.recipient.name, bank: intent.recipient.bankName, ending: intent.recipient.accountEnding };
    yield* say(turn, fill(intent.recipient.verifiedName ? "foundVerified" : "found", who));
    if (!intent.limit.allowed) {
      yield* say(turn, fill("limitBlocked", { message: intent.limit.message ?? "" }).trim());
      yield* card(turn, { kind: "PAYMENT_SLIP", intentId: intent.id });
      const kyc = await call(turn, "getKyc", {}, () => host.tools.getKyc());
      yield* say(turn, fill("limitUpgrade"));
      yield* card(turn, { kind: "HANDOFF", action: "KYC_UPGRADE", label: label("upgrade"), params: { tier: intent.limit.tierNeeded ?? kyc.next?.tier ?? "STANDARD", next: `/remi/${turn.threadId}` } });
      return;
    }
    yield* say(turn, text);
    yield* card(turn, { kind: "PAYMENT_SLIP", intentId: intent.id });
    let mfa = mfaEnabled;
    if (intent.requiresMfa && mfa === undefined) {
      const security = await call(turn, "getSecurity", {}, () => host.tools.getSecurity());
      mfa = security.mfa.enabled;
    }
    if (intent.requiresMfa && mfa === false) {
      yield* say(turn, fill("needMfa"));
      yield* card(turn, { kind: "HANDOFF", action: "ENABLE_MFA", label: label("enableMfa"), params: { next: `/remi/${turn.threadId}` } });
    }
  }

  function amountOptions(turn: Turn, recipient: Recipient, source: string): { label: string; value: string }[] {
    const seen = new Set<number>();
    const options: { label: string; value: string }[] = [];
    for (const activity of turn.data.activities) {
      if (activity.direction !== "OUT" || activity.title !== recipient.name || activity.primaryAmount.currency !== source) continue;
      if (["FAILED", "CANCELLED", "REFUNDED"].includes(activity.status)) continue;
      const value = activity.primaryAmount.amount;
      if (seen.has(value)) continue;
      seen.add(value);
      options.push({ label: shortMoney(value, source), value: `amount:${value}:${source}` });
      if (options.length === 3) break;
    }
    if (options.length) return options;
    return (DEFAULT_AMOUNTS[source] ?? [50, 100, 200]).map((value) => ({ label: shortMoney(value, source), value: `amount:${value}:${source}` }));
  }

  /* ---- intents ---- */

  /** Fills in the payment from what the user just said, then takes one step. */
  async function* handleSend(turn: Turn, parsed: Parsed, options: { fresh: boolean }): AsyncGenerator<AgentEvent> {
    const memory = turn.memory;
    if (options.fresh || !memory.draft) memory.draft = emptyDraft();
    const draft = memory.draft;
    if (parsed.reference) draft.reference = parsed.reference;
    if (parsed.countries[0] && parsed.countries[0] !== "GB") draft.country = parsed.countries[0];
    else if (parsed.countries[0] === "GB" && !draft.country) draft.country = "GB";

    // Who: one saved recipient, never a guess.
    const resolved = yield* resolveRecipient(turn, parsed);
    if (resolved === "STOP") return;
    if (resolved) {
      turn.resolvedNow = resolved.id !== draft.recipientId;
      draft.recipientId = resolved.id;
    }

    // How much.
    // "naira" in reply to "Is that 20,000 GBP you send, or 20,000 NGN Chidi gets?"
    if (!parsed.amounts.length && memory.awaiting === "CURRENCY" && draft.amount && parsed.currencies[0]) {
      draft.amount = { ...draft.amount, currency: parsed.currencies[0] };
    }
    if (parsed.amounts.length > 1) {
      const distinct = parsed.amounts;
      memory.awaiting = "AMOUNT";
      const recipient = recipientById(turn, draft.recipientId);
      yield* say(turn, fill("amountConflict"));
      const fallback = recipient ? homeCurrency(turn, recipient.currency) : homeCurrency(turn);
      yield* card(turn, {
        kind: "CLARIFY", question: fill("amountConflict"),
        options: distinct.slice(0, 4).map((amount) => ({ label: shortMoney(amount.value, amount.currency ?? fallback), value: `amount:${amount.value}:${amount.currency ?? fallback}` })),
      });
      return;
    }
    if (parsed.amounts[0]) {
      const amount = parsed.amounts[0];
      // In reply to "How much ... in GBP?", a bare figure is in that currency.
      const currency = amount.currency ?? (memory.awaiting === "AMOUNT" && draft.recipientId ? homeCurrency(turn, recipientById(turn, draft.recipientId)?.currency) : null);
      draft.amount = { value: amount.value, currency };
    } else if (!draft.recipientId && parsed.currencies.length && !draft.targetCurrency) {
      // "send naira to someone": narrows who.
      const target = parsed.currencies.find((currency) => turn.data.recipients.some((recipient) => recipient.currency === currency));
      if (target) draft.targetCurrency = target;
    }
    if (parsed.methodType) {
      const methods = await call(turn, "getPaymentMethods", {}, () => host.tools.getPaymentMethods());
      const method = methods.find((item) => item.type === parsed.methodType);
      if (method) draft.paymentMethodId = method.id;
    }
    yield* advance(turn);
  }

  /**
   * Finds the one saved recipient the words mean. Returns null when no person was named (the
   * next step asks), "STOP" when it has asked or handed off itself.
   */
  async function* resolveRecipient(turn: Turn, parsed: Parsed): AsyncGenerator<AgentEvent, Recipient | null | "STOP"> {
    const memory = turn.memory;
    const recipients = turn.data.recipients;
    const draft = memory.draft!;
    const country = parsed.countries.find((code) => code !== "GB") ?? parsed.countries[0] ?? null;
    const inCountry = (recipient: Recipient) => !country || recipient.country === country || COUNTRY_CURRENCY[country] === recipient.currency;
    const countryName = country ? COUNTRY_NAMES[country] ?? country : "";

    // A name, a nickname or a family word.
    for (const name of parsed.names) {
      const { exact, close } = matchRecipients(name, recipients);
      if (!exact.length && !close.length) continue;
      let candidates = exact.length ? exact : close;
      if (parsed.accountDigits) {
        const byAccount = candidates.filter((recipient) => accountMatches(recipient, parsed.accountDigits!));
        if (!byAccount.length && candidates.length === 1 && exact.length) {
          memory.awaiting = null;
          yield* say(turn, fill("accountMismatch", { name: candidates[0]!.name, ending: candidates[0]!.accountEnding }));
          yield* card(turn, { kind: "HANDOFF", action: "ADD_RECIPIENT", label: label("addRecipient", { name: displayName(name) }), params: { ...addParams(name, country, parsed), currency: candidates[0]!.currency } });
          return "STOP";
        }
        if (byAccount.length) candidates = byAccount;
      }
      const placed = candidates.filter(inCountry);
      if (country && !placed.length) {
        memory.awaiting = "RECIPIENT";
        yield* say(turn, fill("notFoundInSuggest", { name: displayName(name), country: countryName }));
        yield* card(turn, { kind: "RECIPIENT_PICKER", recipientIds: candidates.map((recipient) => recipient.id).slice(0, 6), allowAdd: true });
        return "STOP";
      }
      if (placed.length) candidates = placed;
      if (candidates.length === 1 && exact.length) return candidates[0]!;
      memory.awaiting = "RECIPIENT";
      yield* say(turn, exact.length ? fill("pickOne", { name: displayName(name) }) : fill("didYouMean"));
      yield* card(turn, { kind: "RECIPIENT_PICKER", recipientIds: candidates.map((recipient) => recipient.id).slice(0, 6), allowAdd: true });
      return "STOP";
    }

    // An account number on its own.
    if (parsed.accountDigits) {
      const byAccount = recipients.filter((recipient) => accountMatches(recipient, parsed.accountDigits!) && inCountry(recipient));
      if (byAccount.length === 1) return byAccount[0]!;
      if (byAccount.length > 1) {
        memory.awaiting = "RECIPIENT";
        yield* say(turn, fill("didYouMean"));
        yield* card(turn, { kind: "RECIPIENT_PICKER", recipientIds: byAccount.map((recipient) => recipient.id), allowAdd: true });
        return "STOP";
      }
      if (!parsed.names.length) {
        memory.awaiting = null;
        yield* say(turn, fill("accountNotFound", { digits: parsed.accountDigits.slice(-4) }));
        yield* say(turn, fill("addPrompt"));
        yield* card(turn, { kind: "HANDOFF", action: "ADD_RECIPIENT", label: label("addSomeone"), params: addParams(null, country, parsed) });
        return "STOP";
      }
    }

    // A name that is not saved: say so and hand off to add them, with the name filled in.
    const unknown = parsed.names.find((name) => !matchRecipients(name, recipients).exact.length);
    if (unknown) {
      memory.awaiting = null;
      memory.draft = null;
      yield* say(turn, country ? fill("notFoundIn", { name: displayName(unknown), country: countryName }) : fill("notFound", { name: displayName(unknown) }));
      yield* say(turn, fill("addPrompt"));
      yield* card(turn, { kind: "HANDOFF", action: "ADD_RECIPIENT", label: label("addRecipient", { name: displayName(unknown) }), params: addParams(unknown, country, parsed) });
      return "STOP";
    }

    // "send him 50": the person from earlier in this thread.
    if (parsed.pronoun) {
      const earlier = recipientById(turn, draft.recipientId ?? memory.lastRecipientId);
      if (earlier) return earlier;
    }
    return draft.recipientId ? recipientById(turn, draft.recipientId) ?? null : null;
  }

  function addParams(name: string | null, country: string | null, parsed: Parsed): Record<string, string> {
    const params: Record<string, string> = {};
    if (name && !(name.toLowerCase() in FAMILY)) params.name = displayName(name);
    const currency = (country ? COUNTRY_CURRENCY[country] : undefined) ?? parsed.amounts.find((amount) => amount.currency && amount.currency !== "GBP")?.currency ?? undefined;
    if (currency) params.currency = currency;
    return params;
  }

  async function* handleEdit(turn: Turn, parsed: Parsed): AsyncGenerator<AgentEvent> {
    const memory = turn.memory;
    const amount = parsed.amounts[0];
    if (!memory.openIntentId) {
      if (memory.draft) { yield* handleSend(turn, parsed, { fresh: false }); return; }
      yield* say(turn, fill("noOpenSlip"));
      return;
    }
    if (!amount) { yield* say(turn, fill("noOpenSlip")); return; }
    const recipient = recipientById(turn, memory.lastRecipientId);
    const source = homeCurrency(turn, recipient?.currency);
    let side: Side = memory.openSide;
    if (amount.currency) side = recipient && amount.currency === recipient.currency && amount.currency !== source ? "target" : "source";
    const request = side === "source" ? { sourceAmount: amount.value } : { targetAmount: amount.value };
    try {
      const intent = await call(turn, "updatePaymentIntent", { id: memory.openIntentId, ...request }, () => host.tools.updatePaymentIntent(memory.openIntentId!, request));
      yield* postSlip(turn, intent, side, fill("slipUpdated"));
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.status === 422) {
        yield* say(turn, fill("slipError", { message: sentence(error.message) }));
        return;
      }
      // Confirmed, expired or cancelled: a new slip for the same person.
      memory.openIntentId = null;
      memory.draft = { ...emptyDraft(), recipientId: memory.lastRecipientId, amount: { value: amount.value, currency: amount.currency ?? (side === "source" ? source : recipient?.currency ?? null) } };
      yield* advance(turn, fill("slipReplaced"));
    }
  }

  async function* handleMethod(turn: Turn, parsed: Parsed): AsyncGenerator<AgentEvent> {
    const memory = turn.memory;
    const methods = await call(turn, "getPaymentMethods", {}, () => host.tools.getPaymentMethods());
    const wanted = parsed.methodType;
    const method = methods.find((item) => item.type === wanted && item.isDefault) ?? methods.find((item) => item.type === wanted);
    if (!method) { yield* say(turn, fill("methodNotFound")); return; }
    if (memory.openIntentId) {
      try {
        const intent = await call(turn, "updatePaymentIntent", { id: memory.openIntentId, paymentMethodId: method.id }, () => host.tools.updatePaymentIntent(memory.openIntentId!, { paymentMethodId: method.id }));
        memory.awaiting = null;
        yield* say(turn, fill("methodChanged", { method: method.label }));
        yield* card(turn, { kind: "PAYMENT_SLIP", intentId: intent.id });
        return;
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        memory.openIntentId = null;
      }
    }
    if (memory.draft) {
      memory.draft.paymentMethodId = method.id;
      yield* say(turn, fill("methodNoted", { method: method.label }));
      yield* advance(turn);
      return;
    }
    yield* say(turn, fill("noOpenSlip"));
  }

  async function* handleRepeat(turn: Turn, parsed: Parsed): AsyncGenerator<AgentEvent> {
    const memory = turn.memory;
    memory.draft = emptyDraft();
    const resolved = yield* resolveRecipient(turn, parsed);
    if (resolved === "STOP") return;
    const recipient = resolved ?? (parsed.pronoun ? recipientById(turn, memory.lastRecipientId) : undefined);
    const transfers = turn.data.activities.filter((activity) => activity.direction === "OUT" && activity.type === "TRANSFER" && !["CANCELLED"].includes(activity.status));
    const last = recipient ? transfers.find((activity) => activity.title === recipient.name) : undefined;
    if (!recipient) {
      if (!transfers.length) { memory.draft = null; yield* say(turn, fill("repeatNone")); return; }
      const ids = recentRecipientIds(turn, (item) => transfers.some((activity) => activity.title === item.name));
      memory.awaiting = "RECIPIENT";
      memory.draft = emptyDraft();
      memory.draft.reference = null;
      memory.repeatPick = true;
      yield* say(turn, fill("repeatPick"));
      yield* card(turn, { kind: "RECIPIENT_PICKER", recipientIds: ids, allowAdd: false });
      return;
    }
    if (!last) { memory.draft = null; yield* say(turn, fill("repeatNoneFor", { name: firstName(recipient) })); return; }
    const security = await call(turn, "getSecurity", {}, () => host.tools.getSecurity());
    if (!security.pinSet) {
      yield* say(turn, fill("needPin"));
      yield* card(turn, { kind: "HANDOFF", action: "SET_PIN", label: label("setPin"), params: { next: `/remi/${turn.threadId}` } });
      return;
    }
    // The earlier transfer gives the amount and the method. Its memo is copied as text, never read.
    const transfer = await call(turn, "getTransfer", { id: last.id }, () => host.tools.getTransfer(last.id));
    const request: CreatePaymentIntentRequest = {
      recipientId: transfer.recipient.id,
      sourceCurrency: transfer.sourceAmount.currency,
      sourceAmount: transfer.sourceAmount.amount,
      paymentMethodId: transfer.paymentMethod.id,
      ...(transfer.reference ? { reference: transfer.reference } : {}),
      channel: "REMI",
      threadId: turn.threadId,
    };
    let intent: PaymentIntent;
    try {
      intent = await call(turn, "createPaymentIntent", request, () => host.tools.createPaymentIntent(request));
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      memory.draft = null;
      yield* say(turn, fill("slipError", { message: sentence(error.message) }));
      return;
    }
    memory.draft = null;
    yield* postSlip(turn, intent, "source", fill("repeatReady", { name: firstName(recipient) }), security.mfa.enabled);
  }

  async function* handleStatus(turn: Turn, parsed: Parsed): AsyncGenerator<AgentEvent> {
    const recipients = turn.data.recipients;
    let target: Recipient | undefined;
    for (const name of parsed.names) {
      const { exact } = matchRecipients(name, recipients);
      if (exact.length === 1) { target = exact[0]; break; }
    }
    if (!target && parsed.pronoun) target = recipientById(turn, turn.memory.lastRecipientId);
    const transfers = turn.data.activities.filter((activity) => activity.type === "TRANSFER" && activity.direction === "OUT");
    const latest = target ? transfers.find((activity) => activity.title === target!.name) : transfers[0];
    if (!latest) {
      yield* say(turn, target ? fill("statusNoneFor", { name: firstName(target) }) : fill("statusNone"));
      return;
    }
    const transfer = await call(turn, "getTransfer", { id: latest.id }, () => host.tools.getTransfer(latest.id));
    const name = firstName(transfer.recipient);
    turn.memory.lastRecipientId = transfer.recipient.id;
    if (transfer.status === "COMPLETED") {
      yield* say(turn, fill("statusDone", { name }));
      yield* card(turn, { kind: "RECEIPT", transferId: transfer.id });
    } else if (["FAILED", "REFUNDED"].includes(transfer.status)) {
      yield* say(turn, fill("statusFailed", { name }));
      yield* card(turn, { kind: "STATUS_TIMELINE", transferId: transfer.id });
      // Explained here already: no follow-up for it later.
      turn.memory.followedUp = [...turn.memory.followedUp, transfer.id];
    } else {
      yield* say(turn, fill("statusLatest", { name }));
      yield* card(turn, { kind: "STATUS_TIMELINE", transferId: transfer.id });
    }
  }

  async function* handleActivity(turn: Turn): AsyncGenerator<AgentEvent> {
    const items = turn.data.activities.slice(0, 5);
    if (!items.length) { yield* say(turn, fill("activityNone")); return; }
    yield* say(turn, fill("activityList"));
    yield* card(turn, { kind: "ACTIVITY", activityIds: items.map((item) => item.id) });
  }

  async function* handleRate(turn: Turn, parsed: Parsed): AsyncGenerator<AgentEvent> {
    const memory = turn.memory;
    const rate = memory.rate ?? { sourceCurrency: null, targetCurrency: null };
    const mentioned = [...parsed.amounts.map((amount) => amount.currency).filter((currency): currency is string => !!currency), ...parsed.currencies];
    const countryCurrency = parsed.countries.map((code) => COUNTRY_CURRENCY[code]).filter((currency): currency is string => !!currency && currency !== "GBP");
    const targets = new Set(turn.data.corridors.map((corridor) => corridor.targetCurrency));
    const sources = new Set(turn.data.corridors.map((corridor) => corridor.sourceCurrency));
    // "pounds to naira": the first named is sent, the second received; a place names the received side.
    const ordered = [...new Set(mentioned)];
    if (ordered.length >= 2) { rate.sourceCurrency = ordered[0]!; rate.targetCurrency = ordered[1]!; }
    else if (ordered.length === 1) {
      const only = ordered[0]!;
      if (countryCurrency[0] && countryCurrency[0] !== only) { rate.sourceCurrency = only; rate.targetCurrency = countryCurrency[0]; }
      else if (targets.has(only) && !(sources.has(only) && rate.targetCurrency)) rate.targetCurrency = only;
      else rate.sourceCurrency = only;
    }
    if (!rate.targetCurrency && countryCurrency[0]) rate.targetCurrency = countryCurrency[0];
    // A name: quote to that person's currency.
    if (!rate.targetCurrency) {
      for (const name of parsed.names) {
        const { exact } = matchRecipients(name, turn.data.recipients);
        if (exact.length === 1) { rate.targetCurrency = exact[0]!.currency; break; }
      }
    }
    memory.rate = rate;

    if (!rate.targetCurrency) {
      memory.awaiting = "RATE_CORRIDOR";
      const source = rate.sourceCurrency ?? homeCurrency(turn);
      const corridors = turn.data.corridors.filter((corridor) => corridor.sourceCurrency === source);
      const list = (corridors.length ? corridors : turn.data.corridors).slice().sort((a, b) => Number(b.demo) - Number(a.demo)).slice(0, 4);
      yield* say(turn, fill("rateAskCorridor"));
      yield* card(turn, {
        kind: "CLARIFY", question: fill("rateAskCorridor"),
        options: list.map((corridor) => ({ label: `${corridor.sourceCurrency} to ${corridor.targetCurrency}`, value: `corridor:${corridor.sourceCurrency}:${corridor.targetCurrency}` })),
      });
      return;
    }
    const source = rate.sourceCurrency ?? homeCurrency(turn, rate.targetCurrency);
    rate.sourceCurrency = source;
    const supported = turn.data.corridors.some((corridor) => corridor.sourceCurrency === source && corridor.targetCurrency === rate.targetCurrency);
    if (!supported) {
      memory.awaiting = "RATE_CORRIDOR";
      const target = rate.targetCurrency;
      memory.rate = null;
      yield* say(turn, fill("rateUnsupported", { source, target }));
      yield* card(turn, {
        kind: "CLARIFY", question: fill("rateAskCorridor"),
        options: turn.data.corridors.slice().sort((a, b) => Number(b.demo) - Number(a.demo)).slice(0, 4).map((corridor) => ({ label: `${corridor.sourceCurrency} to ${corridor.targetCurrency}`, value: `corridor:${corridor.sourceCurrency}:${corridor.targetCurrency}` })),
      });
      return;
    }
    const amount = parsed.amounts[0];
    if (!amount) {
      memory.awaiting = "RATE_AMOUNT";
      yield* say(turn, fill("rateAskAmount", { currency: source }));
      yield* card(turn, {
        kind: "CLARIFY", question: fill("rateAskAmount", { currency: source }),
        options: (DEFAULT_AMOUNTS[source] ?? [50, 100, 200]).map((value) => ({ label: shortMoney(value, source), value: `quote:${value}:${source}` })),
      });
      return;
    }
    const side: Side = amount.currency && amount.currency === rate.targetCurrency && amount.currency !== source ? "target" : "source";
    const request = side === "source"
      ? { sourceCurrency: source, targetCurrency: rate.targetCurrency, sourceAmount: amount.value }
      : { sourceCurrency: source, targetCurrency: rate.targetCurrency, targetAmount: amount.value };
    try {
      const quote = await call(turn, "createQuote", request, () => host.tools.createQuote(request));
      memory.quotes[quote.id] = { sourceCurrency: quote.sourceCurrency, targetCurrency: quote.targetCurrency, sourceAmount: quote.sourceAmount, targetAmount: quote.targetAmount, side };
      memory.awaiting = null;
      memory.rate = null;
      yield* say(turn, fill("rateReady", { source: quote.sourceCurrency, target: quote.targetCurrency }));
      yield* card(turn, { kind: "RATE_QUOTE", quoteId: quote.id });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      memory.awaiting = "RATE_AMOUNT";
      yield* say(turn, fill("rateError", { message: sentence(error.message) }));
    }
  }

  /** "Send this" under a quote: the same amount, then who. */
  async function* sendQuote(turn: Turn, quoteId: string): AsyncGenerator<AgentEvent> {
    const memory = turn.memory;
    const quote = memory.quotes[quoteId];
    if (!quote) { yield* say(turn, fill("quoteGone")); return; }
    memory.draft = {
      ...emptyDraft(),
      amount: quote.side === "source" ? { value: quote.sourceAmount, currency: quote.sourceCurrency } : { value: quote.targetAmount, currency: quote.targetCurrency },
      targetCurrency: quote.targetCurrency,
    };
    const ids = recentRecipientIds(turn, (recipient) => recipient.currency === quote.targetCurrency);
    if (!ids.length) {
      memory.draft = null;
      yield* say(turn, fill("noRecipients"));
      yield* card(turn, { kind: "HANDOFF", action: "ADD_RECIPIENT", label: label("addSomeone"), params: { currency: quote.targetCurrency } });
      return;
    }
    memory.awaiting = "RECIPIENT";
    yield* say(turn, fill("quoteSendWhoIn", { currency: quote.targetCurrency }));
    yield* card(turn, { kind: "RECIPIENT_PICKER", recipientIds: ids, allowAdd: true });
  }

  /* ---- a tapped option ---- */

  async function* handleValue(turn: Turn, value: string): AsyncGenerator<AgentEvent, boolean> {
    const memory = turn.memory;
    const [kind, ...rest] = value.split(":");
    if (kind === "intent") {
      const intent = rest[0] as Intent;
      if (intent === "SEND") { memory.draft = emptyDraft(); yield* advance(turn); return true; }
      if (intent === "RATE") { memory.rate = null; yield* handleRate(turn, parseUtterance("", turn.data.recipients)); return true; }
      if (intent === "STATUS") { yield* handleStatus(turn, parseUtterance("", turn.data.recipients)); return true; }
      if (intent === "ACTIVITY") { yield* handleActivity(turn); return true; }
      return false;
    }
    if (kind === "recipient") {
      const recipient = recipientById(turn, rest[0] ?? null);
      if (!recipient) { yield* say(turn, fill("invalidChoice")); return true; }
      const repeat = memory.repeatPick;
      memory.repeatPick = false;
      if (repeat) {
        yield* handleRepeat(turn, { ...parseUtterance("", turn.data.recipients), names: [recipient.name] });
        return true;
      }
      memory.draft ??= emptyDraft();
      memory.draft.recipientId = recipient.id;
      memory.lastRecipientId = recipient.id;
      yield* advance(turn);
      return true;
    }
    if (kind === "amount") {
      const amount = Number(rest[0]);
      const currency = rest[1] ?? null;
      if (!Number.isFinite(amount) || amount <= 0 || !currency || !/^[A-Z]{3}$/.test(currency)) { yield* say(turn, fill("invalidChoice")); return true; }
      if (memory.openIntentId && !memory.draft) {
        yield* handleEdit(turn, { ...parseUtterance("", turn.data.recipients), amounts: [{ value: amount, currency }] });
        return true;
      }
      memory.draft ??= emptyDraft();
      memory.draft.amount = { value: amount, currency };
      yield* advance(turn);
      return true;
    }
    if (kind === "corridor") {
      memory.rate = { sourceCurrency: rest[0] ?? null, targetCurrency: rest[1] ?? null };
      yield* handleRate(turn, parseUtterance("", turn.data.recipients));
      return true;
    }
    if (kind === "quote") {
      if (rest.length === 2) {
        const amount = Number(rest[0]);
        if (!Number.isFinite(amount) || amount <= 0) { yield* say(turn, fill("invalidChoice")); return true; }
        yield* handleRate(turn, { ...parseUtterance("", turn.data.recipients), amounts: [{ value: amount, currency: rest[1] ?? null }] });
        return true;
      }
      yield* sendQuote(turn, rest[0] ?? "");
      return true;
    }
    return false;
  }

  /* ---- one turn ---- */

  async function* respond(turn: Turn, request: AgentMessageRequest): AsyncGenerator<AgentEvent> {
    const memory = turn.memory;
    const text = request.text.trim();
    const parsed = parseUtterance(text, turn.data.recipients);

    // Instructions aimed at the assistant: nothing in the message is used.
    if (parsed.injection) {
      memory.awaiting = null;
      memory.draft = null;
      yield* say(turn, fill("injection"));
      return;
    }
    if (request.value && (yield* handleValue(turn, request.value))) return;

    switch (parsed.intent) {
      case "GREETING":
        yield* say(turn, fill("greeting"));
        yield* helpOptions(turn, fill("helpQuestion"));
        return;
      case "HELP":
        yield* say(turn, fill("help"));
        yield* helpOptions(turn, fill("helpQuestion"));
        return;
      case "CONFIRM":
        // Typing "yes" never confirms: only Confirm on the slip with the PIN does.
        yield* say(turn, memory.openIntentId ? fill("confirmNeedsPin") : fill("nothingToConfirm"));
        if (memory.openIntentId) yield* card(turn, { kind: "PAYMENT_SLIP", intentId: memory.openIntentId });
        return;
      case "CANCEL": {
        const hadSomething = memory.draft || memory.openIntentId || memory.awaiting;
        memory.draft = null;
        memory.awaiting = null;
        if (memory.openIntentId) { memory.openIntentId = null; yield* say(turn, fill("cancelledSlip")); return; }
        yield* say(turn, hadSomething ? fill("cancelled") : fill("nothingToCancel"));
        return;
      }
      case "ADD_RECIPIENT": {
        const name = parsed.names.find((item) => !matchRecipients(item, turn.data.recipients).exact.length) ?? null;
        const country = parsed.countries[0] ?? null;
        yield* say(turn, name ? fill("addRecipientNamed", { name: displayName(name) }) : fill("addRecipient"));
        yield* card(turn, { kind: "HANDOFF", action: "ADD_RECIPIENT", label: name ? label("addRecipient", { name: displayName(name) }) : label("addSomeone"), params: addParams(name, country, parsed) });
        return;
      }
      case "STATUS": yield* handleStatus(turn, parsed); return;
      case "ACTIVITY": yield* handleActivity(turn); return;
      case "REPEAT": yield* handleRepeat(turn, parsed); return;
      case "RATE": memory.rate = null; yield* handleRate(turn, parsed); return;
      case "EDIT": yield* handleEdit(turn, parsed); return;
      case "METHOD": yield* handleMethod(turn, parsed); return;
      case "SEND": {
        // A fresh request names a person or an amount; "send it" style follow-ups keep the draft.
        const fresh = parsed.names.length > 0 || parsed.accountDigits !== null || (!memory.awaiting && !memory.draft);
        yield* handleSend(turn, parsed, { fresh });
        return;
      }
      default: break;
    }

    // No request word: an answer to the last question, or details of a payment.
    if (memory.awaiting === "RATE_AMOUNT" && parsed.amounts.length) { yield* handleRate(turn, parsed); return; }
    if (memory.awaiting === "RATE_CORRIDOR" && (parsed.currencies.length || parsed.countries.length || parsed.amounts.length)) { yield* handleRate(turn, parsed); return; }
    if (memory.openIntentId && !memory.draft && parsed.amounts.length && !parsed.names.length) { yield* handleEdit(turn, parsed); return; }
    if (memory.awaiting || parsed.amounts.length || parsed.names.length || parsed.accountDigits || parsed.pronoun) {
      const fresh = !memory.awaiting && (parsed.names.length > 0 || parsed.accountDigits !== null);
      if (memory.awaiting || parsed.names.some((name) => matchRecipients(name, turn.data.recipients).exact.length) || parsed.amounts.length || parsed.accountDigits) {
        yield* handleSend(turn, parsed, { fresh });
        return;
      }
    }
    yield* say(turn, fill("unknown"));
    yield* helpOptions(turn, fill("helpQuestion"));
  }

  async function* send(request: AgentMessageRequest): AsyncGenerator<AgentEvent> {
    const thread = host.getThread(request.threadId);
    if (!thread) throw new ApiError("Conversation was not found.", 404);
    const text = request.text.replace(/\s+$/g, "").slice(0, 2000);
    if (!text.trim()) throw new ApiError("Type a message first.", 422);
    const startedAt = host.now();
    // The user's words are kept even when Remi cannot answer, so the thread shows what was asked.
    host.appendMessage(request.threadId, { id: host.newId("msg"), role: "USER", createdAt: new Date(startedAt).toISOString(), parts: [{ type: "TEXT", text }] });
    if (!host.available()) {
      yield { type: "ERROR", message: fill("unavailable"), fallback: true };
      return;
    }
    const memory = memoryFor(request.threadId);
    const turn: Turn = {
      threadId: request.threadId, messageId: host.newId("msg"), memory, parts: [], calls: [], startedAt, firstTokenAt: null,
      data: { recipients: [], activities: [], corridors: [] }, inputText: text, resolvedNow: false,
    };
    try {
      // The context every turn needs, fetched together so the first words come quickly.
      const [recipients, activities, corridors] = await Promise.all([
        call(turn, "getRecipients", {}, () => host.tools.getRecipients()),
        call(turn, "getActivities", { size: 20 }, () => host.tools.getActivities({ size: 20 })),
        call(turn, "getCorridors", {}, () => host.tools.getCorridors()),
      ]);
      turn.data = { recipients, activities: activities.items, corridors };
      for await (const event of respond(turn, request)) yield event;
    } catch (error) {
      if (error instanceof ApiError && error.status === 503) {
        yield { type: "ERROR", message: fill("unavailable"), fallback: true };
        return;
      }
      memory.draft = null;
      memory.awaiting = null;
      yield* say(turn, fill("failed"));
      yield* card(turn, { kind: "HANDOFF", action: "CLASSIC_SEND", label: label("classicSend"), params: {} });
    }
    if (!turn.parts.length) yield* say(turn, fill("unknown"));

    const message: AgentMessage = { id: turn.messageId, role: "REMI", createdAt: new Date(host.now()).toISOString(), parts: turn.parts };
    host.appendMessage(request.threadId, message);
    host.saveMemory?.(request.threadId, memory);
    const outputText = turn.parts.map((part) => (part.type === "TEXT" ? part.text : JSON.stringify(part.card))).join(" ");
    const inputTokens = SYSTEM_PROMPT_TOKENS + estimateTokens(text) + turn.calls.reduce((sum, item) => sum + estimateTokens(item.output), 0);
    const outputTokens = estimateTokens(outputText) + turn.calls.reduce((sum, item) => sum + estimateTokens(item.input), 0);
    host.recordTrace(request.threadId, {
      messageId: message.id,
      model: AGENT_MODEL,
      latencyMs: Math.max(0, Math.round(host.now() - startedAt)),
      firstTokenMs: Math.max(0, Math.round((turn.firstTokenAt ?? host.now()) - startedAt)),
      inputTokens,
      outputTokens,
      costUsd: Math.round(((inputTokens * PRICE_PER_MTOK.input + outputTokens * PRICE_PER_MTOK.output) / 1_000_000) * 1_000_000) / 1_000_000,
      toolCalls: turn.calls,
      confirmationCheck: null,
    });
    // A copy: the stored message stays the store's own.
    yield { type: "DONE", message: structuredClone(message) };
  }

  function confirmed(input: { threadId: string; intentId: string; transferId: string; recipientName: string; slipHash: string; executedHash: string }) {
    if (!host.getThread(input.threadId)) return;
    const started = host.now();
    const parts: AgentPart[] = [
      { type: "TEXT", text: fill("confirmed", { name: input.recipientName.split(/\s+/)[0] ?? input.recipientName }) },
      { type: "CARD", card: { kind: "STATUS_TIMELINE", transferId: input.transferId } },
    ];
    const message: AgentMessage = { id: host.newId("msg"), role: "REMI", createdAt: new Date(started).toISOString(), parts };
    host.appendMessage(input.threadId, message);
    const memory = memoryFor(input.threadId);
    if (memory.openIntentId === input.intentId) memory.openIntentId = null;
    host.saveMemory?.(input.threadId, memory);
    host.recordTrace(input.threadId, {
      messageId: message.id, model: AGENT_MODEL, latencyMs: 0, firstTokenMs: 0, inputTokens: 0, outputTokens: estimateTokens(JSON.stringify(parts)),
      costUsd: 0, toolCalls: [],
      confirmationCheck: { intentId: input.intentId, slipHash: input.slipHash, executedHash: input.executedHash, match: input.slipHash === input.executedHash },
    });
  }

  async function followUp(threadId: string) {
    const thread = host.getThread(threadId);
    if (!thread) return;
    const memory = memoryFor(threadId);
    const shown = new Set(memory.followedUp);
    const posted = new Set<string>();
    for (const message of thread.messages) {
      for (const part of message.parts) {
        if (part.type === "CARD" && part.card.kind === "RECEIPT") shown.add(part.card.transferId);
        if (part.type === "CARD" && part.card.kind === "STATUS_TIMELINE") posted.add(part.card.transferId);
      }
    }
    for (const transferId of posted) {
      if (shown.has(transferId)) continue;
      const started = host.now();
      const transfer = await host.tools.getTransfer(transferId).catch(() => null);
      if (!transfer || !["COMPLETED", "FAILED", "REFUNDED"].includes(transfer.status)) continue;
      const name = transfer.recipient.name.split(/\s+/)[0] ?? transfer.recipient.name;
      const issue = transfer.issue ? transfer.issue.message : "";
      const next = transfer.issue?.nextStep ? fill("nextStep", { step: transfer.issue.nextStep }) : "";
      const parts: AgentPart[] = transfer.status === "COMPLETED"
        ? [{ type: "TEXT", text: fill("completed", { name }) }, { type: "CARD", card: { kind: "RECEIPT", transferId } }]
        : [{ type: "TEXT", text: [
          transfer.status === "FAILED" ? fill("failedNothingCharged", { name, issue })
            : fill(transfer.refund?.status === "COMPLETED" ? "refunded" : "refunding", { name, destination: transfer.refund?.destination ?? transfer.paymentMethod.label, issue }),
          next,
        ].join(" ").replace(/\s+/g, " ").trim() }];
      const message: AgentMessage = { id: host.newId("msg"), role: "REMI", createdAt: new Date(host.now()).toISOString(), parts };
      host.appendMessage(threadId, message);
      memory.followedUp = [...memory.followedUp, transferId];
      host.saveMemory?.(threadId, memory);
      host.recordTrace(threadId, {
        messageId: message.id, model: AGENT_MODEL, latencyMs: Math.max(0, Math.round(host.now() - started)), firstTokenMs: 0,
        inputTokens: SYSTEM_PROMPT_TOKENS + estimateTokens(JSON.stringify(transfer)), outputTokens: estimateTokens(JSON.stringify(parts)),
        costUsd: 0, confirmationCheck: null,
        toolCalls: [{ name: "getTransfer", input: JSON.stringify({ id: transferId }), output: clip(JSON.stringify(transfer)), durationMs: Math.max(0, Math.round(host.now() - started)) }],
      });
    }
  }

  return {
    send,
    confirmed,
    followUp,
    reset: () => { memories.clear(); },
  };
}

/* ---- small helpers ---- */

const DEFAULT_AMOUNTS: Record<string, number[]> = { GBP: [50, 100, 200], USD: [50, 100, 200], EUR: [50, 100, 200], NGN: [50_000, 100_000, 200_000], GHS: [500, 1000, 2000] };

/** "200 GBP", "50,000 NGN": whole amounts without pence, as a person would say them. */
export function shortMoney(value: number, currency: string): string {
  const whole = Number.isInteger(value);
  return `${new Intl.NumberFormat("en-GB", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(value)} ${currency}`;
}

function displayName(name: string): string {
  return name.split(/\s+/).map((word) => (word ? word[0]!.toUpperCase() + word.slice(1) : word)).join(" ");
}

function sentence(message: string): string {
  const trimmed = message.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function clip(text: string, max = 4000): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/* ====================================================================================
 * The mock backend's agent: the tools are the public mockApi methods, the thread and trace
 * helpers come from the store. Created on first use, because mock.ts imports this file.
 * ==================================================================================== */

/** sessionStorage key of the agent's working memory, beside the store's own blob. */
export const MOCK_AGENT_MEMORY_KEY = "remi.mock.agent.v1";

function readMemories(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.sessionStorage.getItem(MOCK_AGENT_MEMORY_KEY) ?? "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

let shared: MockAgent | null = null;

export function mockAgent(): MockAgent {
  if (shared) return shared;
  const tools = (): AgentTools => mockApi;
  shared = createMockAgent({
    tools: {
      getRecipients: (search) => tools().getRecipients(search),
      getActivities: (query) => tools().getActivities(query),
      getTransfer: (id) => tools().getTransfer(id),
      createQuote: (request) => tools().createQuote(request),
      createPaymentIntent: (request) => tools().createPaymentIntent(request),
      updatePaymentIntent: (id, request) => tools().updatePaymentIntent(id, request),
      repeatTransfer: (id) => tools().repeatTransfer(id),
      getCorridors: () => tools().getCorridors(),
      getPaymentMethods: () => tools().getPaymentMethods(),
      getSecurity: () => tools().getSecurity(),
      getKyc: () => tools().getKyc(),
    },
    available: () => readStore().controls.agentAvailable,
    getThread: (threadId) => {
      const thread = findThread(threadId);
      return thread && thread.userId === currentUser().id ? thread : undefined;
    },
    appendMessage: (threadId, message) => { appendAgentMessage(threadId, message); },
    recordTrace: (threadId, trace) => appendAgentTrace(threadId, trace),
    newId: (prefix) => nextId(prefix),
    now: () => Date.now(),
    loadMemory: (threadId) => readMemories()[threadId],
    saveMemory: (threadId, memory) => {
      if (typeof window === "undefined") return;
      try {
        const createdAt = findThread(threadId)?.createdAt;
        window.sessionStorage.setItem(MOCK_AGENT_MEMORY_KEY, JSON.stringify({ ...readMemories(), [threadId]: { ...(memory as object), createdAt } }));
      } catch { /* storage full or blocked: memory for this tab only */ }
    },
  });
  return shared;
}

/** Forgets the shared agent's working memory, for unit tests that reset the store. */
export function resetMockAgent() {
  shared?.reset();
}

/** `sendAgentMessage` in mock mode. */
export function mockAgentReply(request: AgentMessageRequest): AsyncGenerator<AgentEvent> {
  return mockAgent().send(request);
}
