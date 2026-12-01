import { z } from "zod";
import { ActivityStatus, AgentThreadDetail, KycStatus, KycTier, Money, TransferDetail } from "./types";

/**
 * The admin contract (PRD, operations and compliance). A separate surface with its own
 * login and MFA, for Remi Boost staff on a desktop. In the MVP every money rail is a
 * simulated provider; the provider controls below steer those simulations for demos.
 */

export const AdminSession = z.object({ id: z.string(), name: z.string(), email: z.string() });
export type AdminSession = z.infer<typeof AdminSession>;
/** Admin sign-in always ends in an authenticator code. */
export const AdminChallenge = z.object({ status: z.literal("CHALLENGE"), challengeId: z.string() });
export type AdminChallenge = z.infer<typeof AdminChallenge>;

export const AdminUser = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  country: z.string().length(2),
  kycTier: KycTier,
  kycStatus: KycStatus,
  createdAt: z.string(),
  transfersThisMonth: Money,
});
export type AdminUser = z.infer<typeof AdminUser>;

export const AmlStatus = z.enum(["APPROVED", "REVIEW", "BLOCKED", "NOT_SCREENED"]);
export type AmlStatus = z.infer<typeof AmlStatus>;

export const AdminTransaction = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  recipientName: z.string(),
  status: ActivityStatus,
  channel: z.enum(["REMI", "CLASSIC"]),
  sourceAmount: Money,
  targetAmount: Money,
  aml: AmlStatus,
  createdAt: z.string(),
});
export type AdminTransaction = z.infer<typeof AdminTransaction>;

/** One call to a (simulated) provider: KYC, pay-in, FX, settlement, AML, payout, notification. */
export const ProviderCall = z.object({
  at: z.string(),
  provider: z.string(),
  operation: z.string(),
  outcome: z.enum(["OK", "DECLINED", "TIMEOUT", "REVIEW", "BLOCKED", "FAILED"]),
  latencyMs: z.number().int().nonnegative(),
  detail: z.string(),
});
export type ProviderCall = z.infer<typeof ProviderCall>;

/** A double-entry journal line. Amounts are major units; each entry's debits equal its credits. */
export const JournalLine = z.object({
  entryId: z.string(),
  at: z.string(),
  account: z.string(),
  debit: z.number(),
  credit: z.number(),
  currency: z.string().length(3),
  memo: z.string(),
});
export type JournalLine = z.infer<typeof JournalLine>;

export const AdminTransactionDetail = z.object({
  summary: AdminTransaction,
  transfer: TransferDetail,
  providerTrace: z.array(ProviderCall),
  journal: z.array(JournalLine),
  aml: z.object({ status: AmlStatus, score: z.number(), reasons: z.array(z.string()) }),
});
export type AdminTransactionDetail = z.infer<typeof AdminTransactionDetail>;

export const AdminConversation = z.object({
  id: z.string(),
  userName: z.string(),
  title: z.string(),
  turns: z.number().int().nonnegative(),
  updatedAt: z.string(),
});
export type AdminConversation = z.infer<typeof AdminConversation>;

/** The trace of one Remi turn: model, tool calls, latency, cost and any confirmation check. */
export const AgentTrace = z.object({
  messageId: z.string(),
  model: z.string(),
  latencyMs: z.number().int().nonnegative(),
  firstTokenMs: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative(),
  toolCalls: z.array(z.object({ name: z.string(), input: z.string(), output: z.string(), durationMs: z.number().int().nonnegative() })),
  /** Set when the turn's payment slip was confirmed: the hash on the slip against the hash executed. */
  confirmationCheck: z.object({ intentId: z.string(), slipHash: z.string(), executedHash: z.string(), match: z.boolean() }).nullable(),
});
export type AgentTrace = z.infer<typeof AgentTrace>;

export const AdminConversationDetail = z.object({ thread: AgentThreadDetail, userName: z.string(), traces: z.array(AgentTrace) });
export type AdminConversationDetail = z.infer<typeof AdminConversationDetail>;

/** Emails and texts the platform sent. In the MVP they go to this outbox, not to people. */
export const OutboxMessage = z.object({
  id: z.string(),
  channel: z.enum(["EMAIL", "SMS"]),
  to: z.string(),
  subject: z.string().nullable(),
  body: z.string(),
  transferId: z.string().nullable(),
  createdAt: z.string(),
});
export type OutboxMessage = z.infer<typeof OutboxMessage>;

/** What the simulated providers do next. Changes apply to the next call. */
export const ProviderControls = z.object({
  cardCharge: z.enum(["SUCCESS", "DECLINE", "TIMEOUT", "DELAYED"]),
  bankTransfer: z.enum(["CONFIRM", "DELAYED", "NEVER"]),
  kyc: z.enum(["APPROVE", "REJECT", "REVIEW"]),
  kycDelaySeconds: z.number().int().min(0).max(120),
  aml: z.enum(["APPROVE", "REVIEW", "BLOCK"]),
  payout: z.enum(["SUCCESS", "FAIL", "TIMEOUT"]),
  /** Seconds between transfer states. */
  stepSeconds: z.number().min(0.5).max(60),
  /** Off: Remi is unavailable and the app falls back to the classic screens. */
  agentAvailable: z.boolean(),
});
export type ProviderControls = z.infer<typeof ProviderControls>;

export type AdminTransactionQuery = { search?: string; statuses?: ActivityStatus[]; aml?: AmlStatus[] };

export interface AdminApi {
  adminLogin(request: { email: string; password: string }): Promise<AdminChallenge>;
  completeAdminLogin(request: { challengeId: string; code: string }): Promise<AdminSession>;
  getAdminSession(): Promise<AdminSession>;
  adminLogout(): Promise<void>;
  getAdminUsers(search?: string): Promise<AdminUser[]>;
  getAdminTransactions(query?: AdminTransactionQuery): Promise<AdminTransaction[]>;
  getAdminTransaction(id: string): Promise<AdminTransactionDetail>;
  /** A manual decision on a transfer under AML review. */
  decideReview(id: string, decision: "APPROVE" | "BLOCK"): Promise<AdminTransactionDetail>;
  getConversations(search?: string): Promise<AdminConversation[]>;
  getConversation(id: string): Promise<AdminConversationDetail>;
  getOutbox(): Promise<OutboxMessage[]>;
  getProviderControls(): Promise<ProviderControls>;
  setProviderControls(controls: Partial<ProviderControls>): Promise<ProviderControls>;
  /** Sends the last provider webhook for a transfer again (idempotency demo). */
  replayWebhook(transferId: string): Promise<AdminTransactionDetail>;
}
