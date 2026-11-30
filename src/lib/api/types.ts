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

export const HomeBlockType = z.enum(["BALANCES", "TASKS", "ACTIVITY", "CALCULATOR"]);
export type HomeBlockType = z.infer<typeof HomeBlockType>;

/** The backend controls which home blocks show and in what order. */
export const HomeLayout = z.object({
  blocks: z.array(z.object({ type: HomeBlockType, visible: z.boolean() })),
});
export type HomeLayout = z.infer<typeof HomeLayout>;

export const Balance = z.object({
  id: z.string(),
  currency: z.string().length(3),
  name: z.string(),
  amount: z.number(),
  accountDetails: z.array(z.object({ label: z.string(), value: z.string() })),
});
export type Balance = z.infer<typeof Balance>;

export const ActivityStatus = z.enum(["AWAITING_PAYMENT", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);
export type ActivityStatus = z.infer<typeof ActivityStatus>;

export const Activity = z.object({
  id: z.string(),
  type: z.enum(["TRANSFER", "DEPOSIT", "CONVERSION"]),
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

export const Recipient = z.object({
  id: z.string(),
  name: z.string(),
  currency: z.string().length(3),
  country: z.string(),
  bankName: z.string(),
  accountEnding: z.string(),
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

export type TransferRequest = { quoteId: string; recipientId: string; reference?: string };

/** Everything the frontend asks of a backend. Implemented by mock.ts and http.ts. */
export interface RemiApi {
  getSession(): Promise<Session>;
  getHomeLayout(): Promise<HomeLayout>;
  getCurrencies(): Promise<string[]>;
  getBalances(): Promise<Balance[]>;
  getBalance(id: string): Promise<Balance>;
  getActivities(query?: ActivityQuery): Promise<ActivityPage>;
  getActivity(id: string): Promise<Activity>;
  getRecipients(search?: string): Promise<Recipient[]>;
  getRecipient(id: string): Promise<Recipient>;
  createQuote(request: QuoteRequest): Promise<Quote>;
  createTransfer(request: TransferRequest): Promise<Transfer>;
  cancelTransfer(id: string): Promise<Activity>;
}

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "ApiError";
  }
}
