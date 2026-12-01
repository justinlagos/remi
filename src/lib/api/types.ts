import { z } from "zod";

/**
 * The contract between this frontend and the backend.
 * Every response is validated against these schemas at the boundary,
 * so a mismatched backend fails in one place with a readable error.
 */

export const Money = z.object({ amount: z.number(), currency: z.string().length(3) });
export type Money = z.infer<typeof Money>;

export const Session = z.object({
  user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
  profile: z.object({ id: z.string(), type: z.enum(["PERSONAL", "BUSINESS"]) }),
  locale: z.string(),
  features: z.record(z.string(), z.boolean()),
});
export type Session = z.infer<typeof Session>;

/**
 * The transfer state machine (PRD): created, paid in, converting, settling, paying out and
 * completed, with failed, refunded and under-review branches. AWAITING_PAYMENT means a bank
 * transfer pay-in has not arrived yet. Any failure after pay-in ends in REFUNDED.
 */
export const ActivityStatus = z.enum([
  "CREATED", "AWAITING_PAYMENT", "PAID_IN", "CONVERTING", "SETTLING", "PAYING_OUT", "COMPLETED",
  "FAILED", "REFUNDED", "UNDER_REVIEW", "CANCELLED",
]);
export type ActivityStatus = z.infer<typeof ActivityStatus>;
/** The states a transfer moves through on the way to COMPLETED, in order. */
export const TRANSFER_PROGRESS = ["PAID_IN", "CONVERTING", "SETTLING", "PAYING_OUT", "COMPLETED"] as const;

export const Activity = z.object({
  id: z.string(),
  type: z.enum(["TRANSFER"]),
  /** Where the payment was made: in a conversation with Remi or in the classic screens. */
  channel: z.enum(["REMI", "CLASSIC"]),
  direction: z.enum(["IN", "OUT"]),
  title: z.string(),
  status: ActivityStatus,
  primaryAmount: Money,
  secondaryAmount: Money.nullable(),
  reference: z.string().nullable(),
  createdAt: z.string(),
});
export type Activity = z.infer<typeof Activity>;

export const ActivityPage = z.object({ items: z.array(Activity), nextCursor: z.string().nullable() });
export type ActivityPage = z.infer<typeof ActivityPage>;

export const PayoutType = z.enum(["BANK", "MOBILE_MONEY"]);
export type PayoutType = z.infer<typeof PayoutType>;

/**
 * A saved recipient. `bankName` is the bank or the mobile-money network. `accountEnding` is
 * already masked by the backend. `verifiedName` is true once the account-name check matched.
 */
export const Recipient = z.object({
  id: z.string(),
  name: z.string(),
  nickname: z.string().nullable(),
  currency: z.string().length(3),
  country: z.string(),
  payoutType: PayoutType,
  bankName: z.string(),
  accountEnding: z.string(),
  verifiedName: z.boolean(),
});
export type Recipient = z.infer<typeof Recipient>;

export const Quote = z.object({
  id: z.string(),
  sourceCurrency: z.string().length(3),
  targetCurrency: z.string().length(3),
  sourceAmount: z.number(),
  targetAmount: z.number(),
  rate: z.number(),
  fee: z.object({
    total: z.number(),
    items: z.array(z.object({ label: z.string(), amount: z.number() })),
  }),
  deliveryEstimate: z.string(),
  expiresAt: z.string(),
});
export type Quote = z.infer<typeof Quote>;

export const Transfer = z.object({
  id: z.string(),
  status: ActivityStatus,
  recipientId: z.string(),
  quoteId: z.string(),
  reference: z.string().nullable(),
  sourceAmount: Money,
  targetAmount: Money,
  createdAt: z.string(),
});
export type Transfer = z.infer<typeof Transfer>;

export type ActivityQuery = {
  search?: string;
  statuses?: ActivityStatus[];
  currency?: string;
  cursor?: string | null;
  size?: number;
};

export type QuoteRequest = {
  sourceCurrency: string;
  targetCurrency: string;
  /** Send exactly one of the two amounts. */
  sourceAmount?: number;
  targetAmount?: number;
};



/** Everything the frontend asks of a backend. Implemented by mock.ts and http.ts. */
export interface RemiApi {
  getSession(): Promise<Session>;
  getCurrencies(): Promise<string[]>;
  getActivities(query?: ActivityQuery): Promise<ActivityPage>;
  getActivity(id: string): Promise<Activity>;
  getRecipients(search?: string): Promise<Recipient[]>;
  getRecipient(id: string): Promise<Recipient>;
  createQuote(request: QuoteRequest): Promise<Quote>;
  cancelTransfer(id: string): Promise<Activity>;
}

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "ApiError";
  }
}

/* ------------------------------------------------------------------------------------
 * Add recipient (feature/recipients). Kept as one block at the end of the file.
 * ---------------------------------------------------------------------------------- */

/**
 * One input the backend requires for a recipient in a given currency. The backend owns
 * these rules, so they can change without a frontend release. `label`, `helpText`,
 * `example` and option labels are shown to the user as sent.
 */
export const RecipientField = z.object({
  /** Key of this value in `details` when checking and creating a recipient. */
  key: z.string().min(1),
  label: z.string(),
  type: z.enum(["text", "select"]),
  required: z.boolean(),
  minLength: z.number().int().nonnegative().optional(),
  maxLength: z.number().int().positive().optional(),
  /** Regular expression source without slashes. The whole value must match it. */
  pattern: z.string().optional(),
  example: z.string().optional(),
  helpText: z.string().optional(),
  /** Choices for a `select` field. */
  options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
  inputMode: z.enum(["numeric", "text"]).optional(),
});
export type RecipientField = z.infer<typeof RecipientField>;

export const RecipientRequirements = z.object({
  currency: z.string().length(3),
  /** The payout these fields are for. A currency can offer more than one (GHS: bank or mobile money). */
  payoutType: PayoutType,
  payoutTypes: z.array(PayoutType).min(1),
  fields: z.array(RecipientField),
  /**
   * Whether the account holder's name is checked (`POST /recipients/check`) before the
   * recipient is saved. When false the frontend skips the check and saves straight away.
   */
  nameCheck: z.boolean(),
});
export type RecipientRequirements = z.infer<typeof RecipientRequirements>;

/**
 * Result of checking the account holder's name against the account (payee name
 * verification), independent of any one provider:
 * MATCH the name matches; CLOSE_MATCH it nearly matches, usually with `suggestedName`;
 * NO_MATCH it does not match; UNAVAILABLE the check could not be carried out.
 */
export const NameCheckStatus = z.enum(["MATCH", "CLOSE_MATCH", "NO_MATCH", "UNAVAILABLE"]);
export type NameCheckStatus = z.infer<typeof NameCheckStatus>;

export const NameCheck = z.object({ status: NameCheckStatus, suggestedName: z.string().optional() });
export type NameCheck = z.infer<typeof NameCheck>;

/** Body of both `POST /recipients/check` and `POST /recipients`. `details` is keyed by `RecipientField.key`. */
export type RecipientRequest = { name: string; currency: string; payoutType: PayoutType; nickname?: string; details: Record<string, string> };

/** Merged into the `RemiApi` interface above (TypeScript declaration merging). */
export interface RemiApi {
  /** The first of `payoutTypes` when `payoutType` is left out. */
  getRecipientRequirements(currency: string, payoutType?: PayoutType): Promise<RecipientRequirements>;
  checkRecipientName(request: RecipientRequest): Promise<NameCheck>;
  createRecipient(request: RecipientRequest): Promise<Recipient>;
}

/* ------------------------------------------------------------------------------------
 * Auth (sign in, one-time code, sign up, sign out)
 *
 * The backend owns authentication. It sets and clears an HTTP-only session cookie; the
 * frontend never sees, stores or sends a token or a password outside these requests.
 * `GET /session` answers 401 when there is no session, which surfaces as an ApiError
 * with status 401.
 * ---------------------------------------------------------------------------------- */

/** Shortest password the register form accepts. The backend enforces its own policy. */
export const PASSWORD_MIN_LENGTH = 8;

export const LoginRequest = z.object({ email: z.email(), password: z.string().min(1) });
export type LoginRequest = z.infer<typeof LoginRequest>;

export const RegisterRequest = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
  /** E.164, for example +447700900123. */
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/),
  /** ISO 3166-1 alpha-2 country of residence. */
  country: z.string().length(2),
  password: z.string().min(PASSWORD_MIN_LENGTH),
});
export type RegisterRequest = z.infer<typeof RegisterRequest>;

export const ChallengeRequest = z.object({ challengeId: z.string().min(1), code: z.string().min(1) });
export type ChallengeRequest = z.infer<typeof ChallengeRequest>;

export const AuthAuthenticated = z.object({ status: z.literal("AUTHENTICATED"), session: Session });
export type AuthAuthenticated = z.infer<typeof AuthAuthenticated>;

export const ChallengeMethod = z.enum(["SMS", "EMAIL"]);
export type ChallengeMethod = z.infer<typeof ChallengeMethod>;

/** A one-time code was sent. `destinationHint` is already masked by the backend. */
export const AuthChallenge = z.object({
  status: z.literal("CHALLENGE"),
  challengeId: z.string(),
  method: ChallengeMethod,
  destinationHint: z.string(),
});
export type AuthChallenge = z.infer<typeof AuthChallenge>;

export const AuthResult = z.discriminatedUnion("status", [AuthAuthenticated, AuthChallenge]);
export type AuthResult = z.infer<typeof AuthResult>;

/** Send the code of a pending challenge again, optionally by the other method. */
export const ResendChallengeRequest = z.object({ challengeId: z.string().min(1), method: ChallengeMethod.optional() });
export type ResendChallengeRequest = z.infer<typeof ResendChallengeRequest>;

/**
 * Optional JSON body of a failed auth request. `attemptsRemaining` comes with a wrong
 * password or code (401 or 422) so the user is warned before a lock. `lockedUntil` (ISO 8601)
 * comes with 423 Locked, sent once too many attempts have failed.
 */
export const AuthErrorBody = z.object({
  attemptsRemaining: z.number().int().nonnegative().optional(),
  lockedUntil: z.string().optional(),
});
export type AuthErrorInfo = z.infer<typeof AuthErrorBody>;

/** An ApiError from an auth endpoint, with the extra details the backend sent, if any. */
export class AuthApiError extends ApiError {
  constructor(message: string, status: number, readonly info: AuthErrorInfo = {}) {
    super(message, status);
  }
}

/** Merged into the RemiApi interface above. */
export interface RemiApi {
  login(request: LoginRequest): Promise<AuthResult>;
  /** After sign-up the email code is followed by a phone code: the answer is then the next challenge. */
  completeChallenge(request: ChallengeRequest): Promise<AuthResult>;
  resendChallenge(request: ResendChallengeRequest): Promise<AuthChallenge>;
  register(request: RegisterRequest): Promise<AuthResult>;
  logout(): Promise<void>;
}

/** True when a call failed because there is no signed-in session. */
export function isUnauthenticated(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

/* ------------------------------------------------------------------------------------
 * Expired quotes.
 * ---------------------------------------------------------------------------------- */

/**
 * `POST /transfers` answers 410 Gone when the quote has expired. The send flow then gets a
 * new quote and asks the user to review again. The flow also checks `Quote.expiresAt`
 * itself before confirming, so most expiries never reach the backend.
 */
export function isExpiredQuote(error: unknown): boolean {
  return error instanceof ApiError && error.status === 410;
}

/* ====================================================================================
 * Remi Boost (PRD, 8 Nov 2026). Pay per transfer: the sender pays each transfer by card or
 * bank transfer at confirmation and Remi Boost holds no balances. Every money figure the
 * screens show comes from these responses; the frontend never computes a fee, rate, total
 * or limit.
 * ==================================================================================== */

/* ---- environment ---- */

/** `simulated` is true wherever the money rails are mock providers: screens show "Simulated". */
export const Environment = z.object({ name: z.string(), simulated: z.boolean() });
export type Environment = z.infer<typeof Environment>;

/* ---- corridors and rates ---- */

export const Corridor = z.object({
  sourceCurrency: z.string().length(3),
  targetCurrency: z.string().length(3),
  payoutTypes: z.array(PayoutType).min(1),
  /** Shown in demos (GBP to NGN, USD to NGN). Others are supported but not demoed. */
  demo: z.boolean(),
});
export type Corridor = z.infer<typeof Corridor>;

/** An indicative rate for a corridor, for the rate strip and the Activity screen. */
export const CorridorRate = z.object({
  sourceCurrency: z.string().length(3),
  targetCurrency: z.string().length(3),
  rate: z.number(),
  asOf: z.string(),
});
export type CorridorRate = z.infer<typeof CorridorRate>;

/* ---- payment methods (pay-in) ---- */

export const PaymentMethodType = z.enum(["CARD", "BANK_TRANSFER"]);
export type PaymentMethodType = z.infer<typeof PaymentMethodType>;

/** `label` is written by the backend, for example "Visa ending 4242" or "Bank transfer". */
export const PaymentMethod = z.object({
  id: z.string(),
  type: PaymentMethodType,
  label: z.string(),
  brand: z.string().nullable(),
  last4: z.string().nullable(),
  /** MM/YY for cards. */
  expires: z.string().nullable(),
  isDefault: z.boolean(),
});
export type PaymentMethod = z.infer<typeof PaymentMethod>;

/**
 * Card details are typed into the payment provider's own secure form, never into this app.
 * The form returns a token, which is saved here. On staging the backend lists demo cards
 * whose tokens produce set outcomes; in production `getDemoCards` returns an empty list.
 */
export const DemoCard = z.object({
  token: z.string(),
  label: z.string(),
  outcome: z.enum(["SUCCESS", "DECLINE", "TIMEOUT", "DELAYED"]),
});
export type DemoCard = z.infer<typeof DemoCard>;
export type AddPaymentMethodRequest = { type: "CARD"; providerToken: string } | { type: "BANK_TRANSFER" };

/* ---- KYC tiers and limits (simulated in the MVP) ---- */

export const KycTier = z.enum(["NONE", "BASIC", "STANDARD"]);
export type KycTier = z.infer<typeof KycTier>;
export const KycStatus = z.enum(["NOT_STARTED", "IN_REVIEW", "APPROVED", "REJECTED"]);
export type KycStatus = z.infer<typeof KycStatus>;
export const TierLimits = z.object({ perTransfer: Money, monthly: Money });
export type TierLimits = z.infer<typeof TierLimits>;

/**
 * The user's tier, its limits and this month's use, all worked out by the backend.
 * `status` is the latest upgrade attempt. `next` is the tier an upgrade would give.
 */
export const Kyc = z.object({
  tier: KycTier,
  status: KycStatus,
  limits: TierLimits,
  usage: z.object({ thisMonth: Money, remainingThisMonth: Money }),
  next: z.object({ tier: KycTier, limits: TierLimits }).nullable(),
  rejectionReason: z.string().nullable(),
});
export type Kyc = z.infer<typeof Kyc>;
export const KycDocumentType = z.enum(["PASSPORT", "DRIVING_LICENCE", "NATIONAL_ID"]);
export type KycDocumentType = z.infer<typeof KycDocumentType>;
export type KycSubmission = { documentType: KycDocumentType; document: Blob; selfie: Blob };

/* ---- payment intents: the payment slip ---- */

/**
 * Whether the backend will accept this payment at the user's tier. When `allowed` is false the
 * slip shows `message` and an upgrade to `tierNeeded` instead of Confirm.
 */
export const LimitCheck = z.object({
  allowed: z.boolean(),
  reason: z.enum(["PER_TRANSFER", "MONTHLY", "KYC_IN_REVIEW"]).nullable(),
  tierNeeded: KycTier.nullable(),
  message: z.string().nullable(),
});
export type LimitCheck = z.infer<typeof LimitCheck>;

/**
 * A payment slip is a payment intent kept by the backend: a locked quote (`quote.expiresAt`
 * is the lock), the payment method to charge and a hash of recipient and amounts. Only
 * `confirmPaymentIntent` with the user's PIN and the same hash moves money. Remi and the
 * classic screens both pay through intents.
 */
export const PaymentIntent = z.object({
  id: z.string(),
  status: z.enum(["OPEN", "CONFIRMED", "EXPIRED", "CANCELLED"]),
  channel: z.enum(["REMI", "CLASSIC"]),
  threadId: z.string().nullable(),
  recipient: Recipient,
  quote: Quote,
  paymentMethod: PaymentMethod,
  /** What the card or bank transfer is charged: the send amount with the fee. */
  charge: Money,
  reference: z.string().nullable(),
  confirmationHash: z.string(),
  /** Above the backend's threshold (the $100 equivalent) an authenticator code is needed too. */
  requiresMfa: z.boolean(),
  limit: LimitCheck,
  transferId: z.string().nullable(),
});
export type PaymentIntent = z.infer<typeof PaymentIntent>;

export type CreatePaymentIntentRequest = {
  recipientId: string;
  sourceCurrency: string;
  /** Send exactly one of the two amounts. */
  sourceAmount?: number;
  targetAmount?: number;
  /** The default payment method when left out. */
  paymentMethodId?: string;
  reference?: string;
  channel: "REMI" | "CLASSIC";
  threadId?: string;
};
export type UpdatePaymentIntentRequest = { paymentMethodId?: string; sourceAmount?: number; targetAmount?: number; reference?: string };
export type ConfirmPaymentRequest = { intentId: string; confirmationHash: string; pin: string; mfaCode?: string };

/** Body of a refused confirmation. Codes the slip and PIN sheet react to. */
export const ConfirmErrorBody = z.object({
  code: z.enum(["PIN_INVALID", "PIN_LOCKED", "PIN_NOT_SET", "MFA_REQUIRED", "MFA_INVALID", "QUOTE_EXPIRED", "HASH_MISMATCH", "LIMIT_EXCEEDED"]),
  attemptsRemaining: z.number().int().nonnegative().optional(),
  lockedUntil: z.string().optional(),
});
export type ConfirmErrorInfo = z.infer<typeof ConfirmErrorBody>;
export class PaymentApiError extends ApiError {
  constructor(message: string, status: number, readonly info: ConfirmErrorInfo) {
    super(message, status);
  }
}

/* ---- transfers: status timeline, refunds, receipts ---- */

export const TimelineStep = z.object({
  state: z.enum(TRANSFER_PROGRESS),
  status: z.enum(["DONE", "CURRENT", "UPCOMING", "FAILED"]),
  at: z.string().nullable(),
});
export type TimelineStep = z.infer<typeof TimelineStep>;

/** Why a transfer stopped, in plain language from the backend, with the next step. */
export const TransferIssue = z.object({
  code: z.enum(["CARD_DECLINED", "PAYIN_TIMEOUT", "LIMIT_REACHED", "AML_REVIEW", "AML_BLOCKED", "PAYOUT_FAILED", "PROVIDER_TIMEOUT", "QUOTE_EXPIRED"]),
  message: z.string(),
  nextStep: z.string().nullable(),
});
export type TransferIssue = z.infer<typeof TransferIssue>;

export const TransferDetail = z.object({
  id: z.string(),
  status: ActivityStatus,
  channel: z.enum(["REMI", "CLASSIC"]),
  createdAt: z.string(),
  updatedAt: z.string(),
  recipient: Recipient,
  sourceAmount: Money,
  targetAmount: Money,
  fee: z.object({ total: z.number(), items: z.array(z.object({ label: z.string(), amount: z.number() })) }),
  rate: z.number(),
  charge: Money,
  paymentMethod: PaymentMethod,
  reference: z.string().nullable(),
  timeline: z.array(TimelineStep),
  /** Set while a bank-transfer pay-in is awaited: what to pay, to whom, with which reference. */
  bankTransfer: z.object({
    payee: z.string(), sortCode: z.string(), accountNumber: z.string(), reference: z.string(), amount: Money,
  }).nullable(),
  issue: TransferIssue.nullable(),
  refund: z.object({ status: z.enum(["PENDING", "COMPLETED"]), amount: Money, destination: z.string() }).nullable(),
  /** Plain text, for example "Within 5 minutes". */
  estimatedArrival: z.string().nullable(),
  trackingUrl: z.string().nullable(),
  canCancel: z.boolean(),
  canRepeat: z.boolean(),
});
export type TransferDetail = z.infer<typeof TransferDetail>;

export const Receipt = z.object({
  transferId: z.string(),
  number: z.string(),
  issuedAt: z.string(),
  senderName: z.string(),
  recipient: Recipient,
  sourceAmount: Money,
  fee: Money,
  charge: Money,
  rate: z.number(),
  targetAmount: Money,
  paymentMethodLabel: z.string(),
  status: ActivityStatus,
  shareUrl: z.string().nullable(),
  pdfUrl: z.string().nullable(),
});
export type Receipt = z.infer<typeof Receipt>;

/* ---- security, onboarding and profile ---- */

export const SecuritySettings = z.object({
  pinSet: z.boolean(),
  pinLocked: z.boolean(),
  mfa: z.object({ enabled: z.boolean(), recoveryCodesRemaining: z.number().int().nonnegative() }),
  /** Payments above this need an authenticator code as well as the PIN. */
  mfaThreshold: Money,
});
export type SecuritySettings = z.infer<typeof SecuritySettings>;
/** `otpauthUri` is drawn as a QR code; `secret` is shown for typing in by hand. */
export const MfaEnrolment = z.object({ secret: z.string(), otpauthUri: z.string() });
export type MfaEnrolment = z.infer<typeof MfaEnrolment>;
export const RecoveryCodes = z.object({ recoveryCodes: z.array(z.string()) });
export type RecoveryCodes = z.infer<typeof RecoveryCodes>;
/** 4 to 6 digits. */
export const PIN_PATTERN = /^\d{4,6}$/;

export const OnboardingStep = z.enum(["SET_PIN", "ENABLE_MFA", "KYC_INTRO", "MEET_REMI"]);
export type OnboardingStep = z.infer<typeof OnboardingStep>;
export const Onboarding = z.object({
  steps: z.array(z.object({ step: OnboardingStep, done: z.boolean(), required: z.boolean() })),
});
export type Onboarding = z.infer<typeof Onboarding>;

export const Preferences = z.object({
  emailReceipts: z.boolean(),
  recipientNotice: z.enum(["SMS", "EMAIL", "BOTH"]),
  productNews: z.boolean(),
});
export type Preferences = z.infer<typeof Preferences>;
/** `phone` is masked by the backend. */
export const Profile = z.object({
  name: z.string(), email: z.string(), phone: z.string(), country: z.string().length(2), preferences: Preferences,
});
export type Profile = z.infer<typeof Profile>;

/* ---- notifications ---- */

export const AppNotification = z.object({
  id: z.string(),
  kind: z.enum(["TRANSFER", "SECURITY", "KYC"]),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
  read: z.boolean(),
  /** An in-app path to open, for example /transactions/trf_1. */
  href: z.string().nullable(),
});
export type AppNotification = z.infer<typeof AppNotification>;

/* ---- Remi, the conversational payments agent ---- */

/**
 * Cards Remi posts into the thread. A card names platform records by id; the screens load
 * every amount, rate, fee and recipient from the platform, never from Remi's text.
 * CLARIFY options are suggestions: tapping one sends its `value` as the user's reply.
 */
export const AgentCard = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("PAYMENT_SLIP"), intentId: z.string() }),
  z.object({ kind: z.literal("CLARIFY"), question: z.string(), options: z.array(z.object({ label: z.string(), value: z.string() })) }),
  z.object({ kind: z.literal("RECIPIENT_PICKER"), recipientIds: z.array(z.string()), allowAdd: z.boolean() }),
  z.object({ kind: z.literal("RATE_QUOTE"), quoteId: z.string() }),
  z.object({ kind: z.literal("STATUS_TIMELINE"), transferId: z.string() }),
  z.object({ kind: z.literal("RECEIPT"), transferId: z.string() }),
  z.object({ kind: z.literal("ACTIVITY"), activityIds: z.array(z.string()) }),
  z.object({
    kind: z.literal("HANDOFF"),
    action: z.enum(["ADD_RECIPIENT", "CLASSIC_SEND", "KYC_UPGRADE", "SET_PIN", "ENABLE_MFA"]),
    label: z.string(),
    params: z.record(z.string(), z.string()),
  }),
]);
export type AgentCard = z.infer<typeof AgentCard>;
export const AgentPart = z.discriminatedUnion("type", [
  z.object({ type: z.literal("TEXT"), text: z.string() }),
  z.object({ type: z.literal("CARD"), card: AgentCard }),
]);
export type AgentPart = z.infer<typeof AgentPart>;
export const AgentMessage = z.object({
  id: z.string(),
  role: z.enum(["USER", "REMI"]),
  createdAt: z.string(),
  parts: z.array(AgentPart),
});
export type AgentMessage = z.infer<typeof AgentMessage>;
export const AgentThread = z.object({ id: z.string(), title: z.string(), updatedAt: z.string(), preview: z.string() });
export type AgentThread = z.infer<typeof AgentThread>;
export const AgentThreadDetail = AgentThread.extend({ messages: z.array(AgentMessage) });
export type AgentThreadDetail = z.infer<typeof AgentThreadDetail>;
/** When `available` is false the app offers the classic send flow instead (circuit breaker). */
export const AgentStatus = z.object({ available: z.boolean(), suggestions: z.array(z.string()) });
export type AgentStatus = z.infer<typeof AgentStatus>;
/** The streamed reply: text deltas and cards as they come, then the stored message. */
export const AgentEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("TEXT"), delta: z.string() }),
  z.object({ type: z.literal("CARD"), card: AgentCard }),
  z.object({ type: z.literal("DONE"), message: AgentMessage }),
  z.object({ type: z.literal("ERROR"), message: z.string(), fallback: z.boolean() }),
]);
export type AgentEvent = z.infer<typeof AgentEvent>;
/** `value` is set when the user tapped a CLARIFY option; `text` is what the thread shows. */
export type AgentMessageRequest = { threadId: string; text: string; value?: string };

/** Merged into the RemiApi interface above. */
export interface RemiApi {
  getEnvironment(): Promise<Environment>;
  getCorridors(): Promise<Corridor[]>;
  getCorridorRates(): Promise<CorridorRate[]>;
  getQuote(id: string): Promise<Quote>;

  getPaymentMethods(): Promise<PaymentMethod[]>;
  getDemoCards(): Promise<DemoCard[]>;
  addPaymentMethod(request: AddPaymentMethodRequest): Promise<PaymentMethod>;
  removePaymentMethod(id: string): Promise<void>;
  setDefaultPaymentMethod(id: string): Promise<PaymentMethod>;

  createPaymentIntent(request: CreatePaymentIntentRequest): Promise<PaymentIntent>;
  getPaymentIntent(id: string): Promise<PaymentIntent>;
  updatePaymentIntent(id: string, request: UpdatePaymentIntentRequest): Promise<PaymentIntent>;
  /** A new locked quote for an expired slip. */
  refreshPaymentIntent(id: string): Promise<PaymentIntent>;
  cancelPaymentIntent(id: string): Promise<PaymentIntent>;
  /** Fails with PaymentApiError (codes in ConfirmErrorBody). */
  confirmPaymentIntent(request: ConfirmPaymentRequest): Promise<TransferDetail>;

  getTransfer(id: string): Promise<TransferDetail>;
  /** Calls `onUpdate` on every state change until the returned function is called. */
  subscribeTransfer(id: string, onUpdate: (transfer: TransferDetail) => void): () => void;
  /** A new slip with the same recipient, amount and payment method. */
  repeatTransfer(id: string): Promise<PaymentIntent>;
  getReceipt(transferId: string): Promise<Receipt>;

  getKyc(): Promise<Kyc>;
  submitKyc(submission: KycSubmission): Promise<Kyc>;

  getSecurity(): Promise<SecuritySettings>;
  setPin(pin: string): Promise<SecuritySettings>;
  startMfaEnrolment(): Promise<MfaEnrolment>;
  confirmMfaEnrolment(code: string): Promise<RecoveryCodes>;
  getOnboarding(): Promise<Onboarding>;
  /** Marks an optional or informational step done (KYC intro seen, MFA skipped, Remi met). */
  completeOnboardingStep(step: OnboardingStep): Promise<Onboarding>;
  getProfile(): Promise<Profile>;
  updatePreferences(preferences: Partial<Preferences>): Promise<Profile>;

  getNotifications(): Promise<AppNotification[]>;
  /** All when `ids` is left out. */
  markNotificationsRead(ids?: string[]): Promise<void>;

  updateRecipient(id: string, request: RecipientRequest): Promise<Recipient>;
  deleteRecipient(id: string): Promise<void>;

  getAgentStatus(): Promise<AgentStatus>;
  getThreads(search?: string): Promise<AgentThread[]>;
  createThread(): Promise<AgentThreadDetail>;
  getThread(id: string): Promise<AgentThreadDetail>;
  sendAgentMessage(request: AgentMessageRequest): AsyncIterable<AgentEvent>;
}
