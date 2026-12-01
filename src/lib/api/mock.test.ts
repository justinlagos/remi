import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { mockApi, mockDemo } from "./mock";
import { journalLines, outboxMessages, providerCalls, resetMockStore, setProviderControls, decideReview, amlResult } from "./mock-store";
import {
  Activity, ActivityPage, AgentStatus, AgentThread, AgentThreadDetail, ApiError, AppNotification, Corridor, CorridorRate, DemoCard,
  Environment, Kyc, NameCheck, Onboarding, PaymentApiError, PaymentIntent, PaymentMethod, Profile, Quote, Receipt, Recipient,
  RecipientRequirements, SecuritySettings, Session, TransferDetail, isExpiredQuote, type ConfirmErrorInfo,
} from "./types";
import type { ProviderControls } from "./admin";

const STEP = 2000;

beforeEach(() => { resetMockStore(); });
afterEach(() => { vi.useRealTimers(); });

/** Fakes only Date, so the schedule can be read at any moment while the mock still answers. */
function freezeClock(at = Date.parse("2026-12-15T12:00:00Z")) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at);
  resetMockStore();
  return at;
}
const advance = (ms: number) => vi.setSystemTime(Date.now() + ms);

const refusal = (promise: Promise<unknown>) => promise.then(() => { throw new Error("expected a refusal"); }, (reason: unknown) => reason as PaymentApiError);

/** A slip for Ada (NGN, rcp_1), confirmed with the demo PIN. 50 GBP is below the authenticator threshold. */
async function sendToAda(options: { amount?: number; method?: string; controls?: Partial<ProviderControls> } = {}) {
  if (options.controls) setProviderControls(options.controls);
  const intent = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: options.amount ?? 50, paymentMethodId: options.method, channel: "CLASSIC" });
  const transfer = await mockApi.confirmPaymentIntent({ intentId: intent.id, confirmationHash: intent.confirmationHash, pin: mockDemo.pin, mfaCode: intent.requiresMfa ? mockDemo.code : undefined });
  return { intent, transfer, startedAt: Date.now() };
}

const statusAt = async (id: string, startedAt: number, offset: number) => {
  vi.setSystemTime(startedAt + offset);
  return mockApi.getTransfer(id);
};

/** The mock must obey the same contract the real backend is held to. */
describe("mock backend matches the contract", () => {
  it("returns valid shapes from every read endpoint", async () => {
    Session.parse(await mockApi.getSession());
    expect(z.array(z.string().length(3)).parse(await mockApi.getCurrencies())).toEqual(["GBP", "USD", "NGN", "GHS"]);
    const page = ActivityPage.parse(await mockApi.getActivities());
    Activity.parse(await mockApi.getActivity(page.items[0]!.id));
    const recipients = z.array(Recipient).parse(await mockApi.getRecipients());
    Recipient.parse(await mockApi.getRecipient(recipients[0]!.id));
    Environment.parse(await mockApi.getEnvironment());
    z.array(Corridor).parse(await mockApi.getCorridors());
    z.array(CorridorRate).parse(await mockApi.getCorridorRates());
    z.array(PaymentMethod).parse(await mockApi.getPaymentMethods());
    z.array(DemoCard).parse(await mockApi.getDemoCards());
    const transfer = TransferDetail.parse(await mockApi.getTransfer(page.items[0]!.id));
    Receipt.parse(await mockApi.getReceipt(transfer.id));
    Kyc.parse(await mockApi.getKyc());
    SecuritySettings.parse(await mockApi.getSecurity());
    Onboarding.parse(await mockApi.getOnboarding());
    Profile.parse(await mockApi.getProfile());
    z.array(AppNotification).parse(await mockApi.getNotifications());
    AgentStatus.parse(await mockApi.getAgentStatus());
    const threads = z.array(AgentThread).parse(await mockApi.getThreads());
    AgentThreadDetail.parse(await mockApi.getThread(threads[0]!.id));
    const intent = PaymentIntent.parse(await mockApi.getPaymentIntent("int_1"));
    Quote.parse(await mockApi.getQuote(intent.quote.id));
  });

  it("says the environment is simulated", async () => {
    expect(await mockApi.getEnvironment()).toEqual({ name: "Demo", simulated: true });
  });
});

describe("corridors and quotes", () => {
  it("lists the four corridors, two of them for demos", async () => {
    const corridors = await mockApi.getCorridors();
    expect(corridors.map((corridor) => `${corridor.sourceCurrency}-${corridor.targetCurrency}`)).toEqual(["GBP-NGN", "USD-NGN", "GBP-GHS", "GBP-USD"]);
    expect(corridors.filter((corridor) => corridor.demo).map((corridor) => corridor.targetCurrency)).toEqual(["NGN", "NGN"]);
    expect(corridors.find((corridor) => corridor.targetCurrency === "GHS")!.payoutTypes).toEqual(["BANK", "MOBILE_MONEY"]);
    const rates = await mockApi.getCorridorRates();
    expect(rates.map((rate) => rate.rate)).toEqual([2000, 1575, 19.4, 1.27]);
  });
  it("takes the fee from the source amount", async () => {
    const quote = Quote.parse(await mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "NGN", sourceAmount: 100 }));
    expect(quote.fee.total).toBe(0.75);
    expect(quote.targetAmount).toBe(198500);
    expect(quote.fee.items.reduce((sum, item) => sum + item.amount, 0)).toBeCloseTo(quote.fee.total, 2);
    expect(quote.deliveryEstimate).toBe("Within 5 minutes");
    expect(await mockApi.getQuote(quote.id)).toEqual(quote);
  });
  it("charges a 0.40 fixed fee from USD and uses each corridor's rate", async () => {
    const usd = await mockApi.createQuote({ sourceCurrency: "USD", targetCurrency: "NGN", sourceAmount: 100 });
    expect(usd.fee.items).toEqual([{ label: "Variable fee", amount: 0.45 }, { label: "Fixed fee", amount: 0.4 }]);
    expect(usd.targetAmount).toBe(156161.25);
    expect((await mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "GHS", sourceAmount: 100 })).targetAmount).toBe(1925.45);
    expect((await mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "USD", sourceAmount: 100 })).targetAmount).toBe(126.05);
  });
  it("works backwards from a target amount", async () => {
    const quote = await mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "NGN", targetAmount: 200000 });
    expect(quote.targetAmount).toBe(200000);
    expect(quote.sourceAmount).toBe(100.75);
  });
  it("rejects amounts that do not cover the fee", async () => {
    await expect(mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "NGN", sourceAmount: 0.2 })).rejects.toBeInstanceOf(ApiError);
  });
  it("refuses a pair that is not a corridor with 422 and a plain message", async () => {
    for (const [source, target] of [["NGN", "GBP"], ["USD", "GHS"], ["GBP", "XXX"], ["GBP", "GBP"]]) {
      await expect(mockApi.createQuote({ sourceCurrency: source!, targetCurrency: target!, sourceAmount: 10 }))
        .rejects.toMatchObject({ status: 422, message: `Remi does not send from ${source} to ${target}.` });
    }
  });
});

describe("expired quotes", () => {
  it("lasts 30 minutes, then the next quote for the pair has a new rate", async () => {
    freezeClock();
    const quote = await mockApi.createQuote({ sourceCurrency: "USD", targetCurrency: "NGN", sourceAmount: 50 });
    expect(Date.parse(quote.expiresAt) - Date.now()).toBe(30 * 60_000);
    vi.setSystemTime(Date.parse(quote.expiresAt) + 1);
    const fresh = await mockApi.createQuote({ sourceCurrency: "USD", targetCurrency: "NGN", sourceAmount: 50 });
    expect(fresh.rate).toBeCloseTo(quote.rate * 0.999, 6);
    expect(Date.parse(fresh.expiresAt)).toBeGreaterThan(Date.now());
    // Other pairs keep their rate.
    expect((await mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "NGN", sourceAmount: 50 })).rate).toBe(2000);
  });
});

describe("recipients", () => {
  it("seeds the six invented recipients with masked endings", async () => {
    const recipients = await mockApi.getRecipients();
    expect(recipients.map((recipient) => [recipient.name, recipient.currency, recipient.payoutType, recipient.accountEnding, recipient.verifiedName])).toEqual([
      ["Ada Example", "NGN", "BANK", "4821", true],
      ["Chidi Sample", "NGN", "BANK", "7730", true],
      ["Bisi Example", "NGN", "BANK", "3318", true],
      ["Michael Example", "USD", "BANK", "9989", true],
      ["Kofi Demo", "GHS", "MOBILE_MONEY", "5521", true],
      ["Esi Placeholder", "GHS", "BANK", "0417", false],
    ]);
    expect(recipients[2]!.nickname).toBe("Mum");
    expect((await mockApi.getRecipients("mum")).map((recipient) => recipient.name)).toEqual(["Bisi Example"]);
  });

  it("describes a valid form for every currency and payout type it offers", async () => {
    for (const currency of ["NGN", "USD", "GHS"]) {
      const first = RecipientRequirements.parse(await mockApi.getRecipientRequirements(currency));
      for (const payoutType of first.payoutTypes) {
        const requirements = RecipientRequirements.parse(await mockApi.getRecipientRequirements(currency, payoutType));
        expect(requirements).toMatchObject({ currency, payoutType });
        for (const field of requirements.fields) {
          if (field.pattern && field.example) expect(field.example).toMatch(new RegExp(`^(?:${field.pattern})$`));
          if (field.type === "select") expect(field.options?.length).toBeGreaterThan(0);
        }
      }
    }
  });
  it("asks for the documented fields and name checks", async () => {
    const form = async (currency: string, payoutType?: "BANK" | "MOBILE_MONEY") => {
      const requirements = await mockApi.getRecipientRequirements(currency, payoutType);
      return [requirements.fields.map((field) => field.key), requirements.nameCheck, requirements.payoutTypes];
    };
    expect(await form("NGN")).toEqual([["bankCode", "accountNumber"], true, ["BANK"]]);
    expect(await form("USD")).toEqual([["routingNumber", "accountNumber"], false, ["BANK"]]);
    expect(await form("GHS")).toEqual([["bankCode", "accountNumber"], true, ["BANK", "MOBILE_MONEY"]]);
    expect(await form("GHS", "MOBILE_MONEY")).toEqual([["network", "phoneNumber"], true, ["BANK", "MOBILE_MONEY"]]);
    const networks = (await mockApi.getRecipientRequirements("GHS", "MOBILE_MONEY")).fields[0]!.options!.map((option) => option.label);
    expect(networks).toEqual(["MTN Mobile Money", "Telecel Cash", "AirtelTigo Money"]);
  });
  it("rejects a currency or payout type it has no form for", async () => {
    await expect(mockApi.getRecipientRequirements("GBP")).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.getRecipientRequirements("NGN", "MOBILE_MONEY")).rejects.toMatchObject({ status: 422 });
  });

  const ngn = (name: string) => ({ name, currency: "NGN", payoutType: "BANK" as const, details: { bankCode: "test-bank", accountNumber: "0000005678" } });
  it("checks the name for each documented trigger word", async () => {
    expect(NameCheck.parse(await mockApi.checkRecipientName(ngn("Fay Sample")))).toEqual({ status: "MATCH" });
    expect(await mockApi.checkRecipientName(ngn("Close Sample"))).toEqual({ status: "CLOSE_MATCH", suggestedName: "Clara Sample" });
    expect(await mockApi.checkRecipientName(ngn("WRONG Sample"))).toEqual({ status: "NO_MATCH" });
    expect(await mockApi.checkRecipientName(ngn("Offline Sample"))).toEqual({ status: "UNAVAILABLE" });
    await expect(mockApi.checkRecipientName({ name: "Fay Sample", currency: "USD", payoutType: "BANK", details: { routingNumber: "000000000", accountNumber: "1234" } })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.checkRecipientName({ ...ngn("Fay Sample"), details: { bankCode: "test-bank", accountNumber: "12" } })).rejects.toMatchObject({ status: 422 });
  });
  it("creates, updates and deletes a recipient", async () => {
    const created = Recipient.parse(await mockApi.createRecipient({ ...ngn(" Hana Sample "), nickname: " Auntie " }));
    expect(created).toMatchObject({ name: "Hana Sample", nickname: "Auntie", currency: "NGN", country: "NG", bankName: "Test Bank", accountEnding: "5678", verifiedName: true });
    expect((await mockApi.getRecipients())[0]).toEqual(created);
    const momo = await mockApi.createRecipient({ name: "Yaw Sample", currency: "GHS", payoutType: "MOBILE_MONEY", details: { network: "telecel", phoneNumber: "0201234567" } });
    expect(momo).toMatchObject({ country: "GH", payoutType: "MOBILE_MONEY", bankName: "Telecel Cash", accountEnding: "4567" });
    const updated = await mockApi.updateRecipient(created.id, { ...ngn("Hana Sample"), details: { bankCode: "demo-bank", accountNumber: "0000009999" } });
    expect(updated).toMatchObject({ id: created.id, bankName: "Demo Bank", accountEnding: "9999", nickname: null });
    await mockApi.deleteRecipient(created.id);
    await expect(mockApi.getRecipient(created.id)).rejects.toMatchObject({ status: 404 });
    await expect(mockApi.deleteRecipient(created.id)).rejects.toMatchObject({ status: 404 });
  });
  it("refuses invalid details, unknown banks and unknown currencies", async () => {
    await expect(mockApi.createRecipient({ ...ngn("Ivo Sample"), details: { bankCode: "nope", accountNumber: "0000000000" } })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.createRecipient({ name: "Ivo Sample", currency: "XXX", payoutType: "BANK", details: {} })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.createRecipient({ ...ngn("  ") })).rejects.toMatchObject({ status: 422 });
  });
});

describe("payment methods", () => {
  it("seeds a default Visa and Bank transfer, and lists four demo cards", async () => {
    expect((await mockApi.getPaymentMethods()).map((method) => [method.label, method.type, method.isDefault])).toEqual([
      ["Visa ending 4242", "CARD", true], ["Bank transfer", "BANK_TRANSFER", false],
    ]);
    expect((await mockApi.getDemoCards()).map((card) => [card.token.slice(-4), card.outcome])).toEqual([
      ["4242", "SUCCESS"], ["0002", "DECLINE"], ["0119", "TIMEOUT"], ["3155", "DELAYED"],
    ]);
  });
  it("adds a demo card, makes it the default and removes it", async () => {
    const card = await mockApi.addPaymentMethod({ type: "CARD", providerToken: "tok_demo_0002" });
    expect(card).toMatchObject({ type: "CARD", label: "Visa ending 0002", last4: "0002", isDefault: false });
    expect((await mockApi.setDefaultPaymentMethod(card.id)).isDefault).toBe(true);
    expect((await mockApi.getPaymentMethods()).filter((method) => method.isDefault).map((method) => method.id)).toEqual([card.id]);
    await mockApi.removePaymentMethod(card.id);
    expect((await mockApi.getPaymentMethods()).find((method) => method.isDefault)?.label).toBe("Visa ending 4242");
    await expect(mockApi.addPaymentMethod({ type: "CARD", providerToken: "tok_real_card" })).rejects.toMatchObject({ status: 422 });
    expect((await mockApi.addPaymentMethod({ type: "BANK_TRANSFER" })).id).toBe("pm_2");
  });
});

describe("payment intents", () => {
  it("locks a quote for 30 seconds and charges the send amount with the fee in it", async () => {
    freezeClock();
    const intent = PaymentIntent.parse(await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 100, channel: "CLASSIC", reference: " Rent " }));
    expect(intent).toMatchObject({ status: "OPEN", channel: "CLASSIC", threadId: null, reference: "Rent", transferId: null, charge: { amount: 100, currency: "GBP" } });
    expect(intent.quote).toMatchObject({ sourceAmount: 100, targetAmount: 198500, rate: 2000 });
    expect(Date.parse(intent.quote.expiresAt) - Date.now()).toBe(30_000);
    expect(intent.paymentMethod.label).toBe("Visa ending 4242");
    advance(30_000);
    expect((await mockApi.getPaymentIntent(intent.id)).status).toBe("EXPIRED");
  });
  it("has a deterministic hash that changes with an update or a refresh", async () => {
    const intent = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 100, channel: "REMI", threadId: "thr_1" });
    expect(intent.confirmationHash).toMatch(/^h_[0-9a-f]{16}$/);
    expect((await mockApi.getPaymentIntent(intent.id)).confirmationHash).toBe(intent.confirmationHash);
    const byBank = await mockApi.updatePaymentIntent(intent.id, { paymentMethodId: "pm_2" });
    expect(byBank.paymentMethod.label).toBe("Bank transfer");
    expect(byBank.quote.id).toBe(intent.quote.id);
    expect(byBank.confirmationHash).not.toBe(intent.confirmationHash);
    const bigger = await mockApi.updatePaymentIntent(intent.id, { targetAmount: 300000 });
    expect(bigger.quote).toMatchObject({ targetAmount: 300000 });
    expect(bigger.confirmationHash).not.toBe(byBank.confirmationHash);
    const refreshed = await mockApi.refreshPaymentIntent(intent.id);
    expect(refreshed.quote.id).not.toBe(bigger.quote.id);
    expect(refreshed.quote.targetAmount).toBe(300000);
    expect(refreshed.confirmationHash).not.toBe(bigger.confirmationHash);
    expect((await mockApi.cancelPaymentIntent(intent.id)).status).toBe("CANCELLED");
    await expect(mockApi.refreshPaymentIntent(intent.id)).rejects.toMatchObject({ status: 409 });
  });
  it("needs an authenticator code above the 100 USD equivalent", async () => {
    expect((await mockApi.getSecurity()).mfaThreshold).toEqual({ amount: 100, currency: "USD" });
    const small = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 78, channel: "CLASSIC" });
    const large = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 79, channel: "CLASSIC" });
    expect([small.requiresMfa, large.requiresMfa]).toEqual([false, true]);
    const missing = await refusal(mockApi.confirmPaymentIntent({ intentId: large.id, confirmationHash: large.confirmationHash, pin: mockDemo.pin }));
    expect(missing).toMatchObject({ status: 401, info: { code: "MFA_REQUIRED" } });
    const wrong = await refusal(mockApi.confirmPaymentIntent({ intentId: large.id, confirmationHash: large.confirmationHash, pin: mockDemo.pin, mfaCode: "000000" }));
    expect(wrong).toMatchObject({ status: 401, info: { code: "MFA_INVALID" } });
    const done = await mockApi.confirmPaymentIntent({ intentId: large.id, confirmationHash: large.confirmationHash, pin: mockDemo.pin, mfaCode: mockDemo.code });
    expect(done.status).toBe("CREATED");
    expect((await mockApi.getPaymentIntent(large.id))).toMatchObject({ status: "CONFIRMED", transferId: done.id });
  });
  it("refuses unknown recipients, methods and pairs that are not corridors", async () => {
    await expect(mockApi.createPaymentIntent({ recipientId: "nope", sourceCurrency: "GBP", sourceAmount: 10, channel: "CLASSIC" })).rejects.toMatchObject({ status: 404 });
    await expect(mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 10, paymentMethodId: "nope", channel: "CLASSIC" })).rejects.toMatchObject({ status: 404 });
    await expect(mockApi.createPaymentIntent({ recipientId: "rcp_4", sourceCurrency: "USD", sourceAmount: 10, channel: "CLASSIC" })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.createPaymentIntent({ recipientId: "rcp_5", sourceCurrency: "USD", sourceAmount: 10, channel: "CLASSIC" })).rejects.toMatchObject({ status: 422 });
    expect((await mockApi.createPaymentIntent({ recipientId: "rcp_5", sourceCurrency: "GBP", sourceAmount: 10, channel: "CLASSIC" })).quote.targetCurrency).toBe("GHS");
  });
});

describe("confirming a payment", () => {
  /** A slip that breaks every rule at once, so each check can be cleared in turn. */
  it("checks expiry, hash, PIN set, PIN lock, PIN, authenticator code and limit, in that order", async () => {
    freezeClock();
    const codes: ConfirmErrorInfo["code"][] = [];
    const attempt = async (request: Parameters<typeof mockApi.confirmPaymentIntent>[0]) => {
      const reason = await refusal(mockApi.confirmPaymentIntent(request));
      expect(reason).toBeInstanceOf(PaymentApiError);
      codes.push(reason.info.code);
      return reason;
    };
    // 4,000 GBP is 5,080 USD: over the STANDARD per-transfer limit and above the authenticator threshold.
    let intent = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 4000, channel: "CLASSIC" });
    expect(intent.limit).toMatchObject({ allowed: false, reason: "PER_TRANSFER", tierNeeded: null });
    advance(31_000);
    expect(await attempt({ intentId: intent.id, confirmationHash: "wrong", pin: "0000" })).toMatchObject({ status: 410 });
    intent = await mockApi.refreshPaymentIntent(intent.id);
    expect(await attempt({ intentId: intent.id, confirmationHash: "wrong", pin: "0000" })).toMatchObject({ status: 409 });
    await mockApi.logout();
    // A newly registered user has no PIN yet.
    await register(`order${Math.random()}@example.com`);
    const own = await mockApi.createRecipient({ name: "Pat Sample", currency: "NGN", payoutType: "BANK", details: { bankCode: "test-bank", accountNumber: "0000001111" } });
    let mine = await mockApi.createPaymentIntent({ recipientId: own.id, sourceCurrency: "GBP", sourceAmount: 500, channel: "CLASSIC" });
    expect(await attempt({ intentId: mine.id, confirmationHash: mine.confirmationHash, pin: "1234" })).toMatchObject({ status: 403 });
    await mockApi.setPin("2468");
    await mockApi.startMfaEnrolment();
    await mockApi.confirmMfaEnrolment(mockDemo.code);
    mine = await mockApi.getPaymentIntent(mine.id);
    for (let i = 0; i < 4; i++) await mockApi.confirmPaymentIntent({ intentId: mine.id, confirmationHash: mine.confirmationHash, pin: "0000" }).catch(() => undefined);
    expect(await attempt({ intentId: mine.id, confirmationHash: mine.confirmationHash, pin: "0000" })).toMatchObject({ status: 423 });
    expect(await attempt({ intentId: mine.id, confirmationHash: mine.confirmationHash, pin: "2468" })).toMatchObject({ status: 423 });
    advance(15 * 60_000 + 1);
    mine = await mockApi.refreshPaymentIntent(mine.id);
    expect(await attempt({ intentId: mine.id, confirmationHash: mine.confirmationHash, pin: "0000" })).toMatchObject({ status: 401, info: { attemptsRemaining: 4 } });
    expect(await attempt({ intentId: mine.id, confirmationHash: mine.confirmationHash, pin: "2468" })).toMatchObject({ status: 401 });
    expect(await attempt({ intentId: mine.id, confirmationHash: mine.confirmationHash, pin: "2468", mfaCode: "999999" })).toMatchObject({ status: 401 });
    expect(await attempt({ intentId: mine.id, confirmationHash: mine.confirmationHash, pin: "2468", mfaCode: mockDemo.code })).toMatchObject({ status: 403 });
    expect(codes).toEqual(["QUOTE_EXPIRED", "HASH_MISMATCH", "PIN_NOT_SET", "PIN_LOCKED", "PIN_LOCKED", "PIN_INVALID", "MFA_REQUIRED", "MFA_INVALID", "LIMIT_EXCEEDED"]);
  });

  it("locks the PIN for 15 minutes on the fifth wrong PIN in a row, and a right PIN resets the count", async () => {
    freezeClock();
    const intent = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 20, channel: "CLASSIC" });
    const wrong = () => refusal(mockApi.confirmPaymentIntent({ intentId: intent.id, confirmationHash: intent.confirmationHash, pin: "9999" }));
    expect((await wrong()).info).toEqual({ code: "PIN_INVALID", attemptsRemaining: 4 });
    expect((await wrong()).info.attemptsRemaining).toBe(3);
    // The right PIN clears the count, even when a later check refuses the payment.
    const large = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 100, channel: "CLASSIC" });
    expect((await refusal(mockApi.confirmPaymentIntent({ intentId: large.id, confirmationHash: large.confirmationHash, pin: mockDemo.pin }))).info.code).toBe("MFA_REQUIRED");
    for (const left of [4, 3, 2, 1]) expect((await wrong()).info).toEqual({ code: "PIN_INVALID", attemptsRemaining: left });
    const locked = await wrong();
    expect(locked).toMatchObject({ status: 423, info: { code: "PIN_LOCKED" } });
    expect(Date.parse(locked.info.lockedUntil!) - Date.now()).toBe(15 * 60_000);
    expect((await mockApi.getSecurity()).pinLocked).toBe(true);
    expect((await mockApi.getNotifications())[0]).toMatchObject({ kind: "SECURITY", title: "Your PIN is locked" });
    advance(15 * 60_000);
    expect((await mockApi.getSecurity()).pinLocked).toBe(false);
    expect(await mockApi.confirmPaymentIntent({ intentId: intent.id, confirmationHash: intent.confirmationHash, pin: mockDemo.pin }).catch((reason: PaymentApiError) => reason.info.code)).toBe("QUOTE_EXPIRED");
  });
});

describe("limits per tier", () => {
  it("STANDARD allows 5,000 USD per transfer; above it there is no tier to upgrade to", async () => {
    const kyc = await mockApi.getKyc();
    expect(kyc).toMatchObject({ tier: "STANDARD", status: "APPROVED", next: null, limits: { perTransfer: { amount: 5000, currency: "USD" }, monthly: { amount: 20000, currency: "USD" } } });
    expect((await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 3937, channel: "CLASSIC" })).limit.allowed).toBe(true);
    const over = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 3938, channel: "CLASSIC" });
    expect(over.limit).toEqual({ allowed: false, reason: "PER_TRANSFER", tierNeeded: null, message: "You can send up to 5,000.00 USD in one transfer at your verification level." });
  });

  it("BASIC allows 200 USD per transfer and 1,000 USD a month, and says how to send more", async () => {
    freezeClock();
    await mockApi.logout();
    await register("basic@example.com");
    expect(await mockApi.getKyc()).toMatchObject({ tier: "BASIC", status: "NOT_STARTED", next: { tier: "STANDARD" }, usage: { thisMonth: { amount: 0 }, remainingThisMonth: { amount: 1000 } } });
    await mockApi.setPin("1357");
    const own = await mockApi.createRecipient({ name: "Lee Sample", currency: "NGN", payoutType: "BANK", details: { bankCode: "test-bank", accountNumber: "0000002222" } });
    const slip = (amount: number) => mockApi.createPaymentIntent({ recipientId: own.id, sourceCurrency: "GBP", sourceAmount: amount, channel: "CLASSIC" });
    const tooBig = await slip(158);
    expect(tooBig.limit).toEqual({ allowed: false, reason: "PER_TRANSFER", tierNeeded: "STANDARD", message: "You can send up to 200.00 USD in one transfer at your verification level. Verify your identity to send more." });
    // New accounts pay by bank transfer until they add a card; in-flight transfers count towards the month.
    for (let i = 0; i < 5; i++) {
      const intent = await slip(150);
      expect(intent.limit.allowed).toBe(true);
      expect(intent.paymentMethod.type).toBe("BANK_TRANSFER");
      await mockApi.confirmPaymentIntent({ intentId: intent.id, confirmationHash: intent.confirmationHash, pin: "1357" });
    }
    expect((await mockApi.getKyc()).usage).toEqual({ thisMonth: { amount: 952.5, currency: "USD" }, remainingThisMonth: { amount: 47.5, currency: "USD" } });
    const sixth = await slip(150);
    expect(sixth.limit).toMatchObject({ allowed: false, reason: "MONTHLY", tierNeeded: "STANDARD" });
    expect(sixth.limit.message).toBe("This would take you over your monthly limit of 1,000.00 USD. You have 47.50 USD left this month. Verify your identity to send more.");
    await expect(mockApi.confirmPaymentIntent({ intentId: sixth.id, confirmationHash: sixth.confirmationHash, pin: "1357" })).rejects.toMatchObject({ status: 403, info: { code: "LIMIT_EXCEEDED" } });

    // While an upgrade is in review, an amount the next tier allows waits for it.
    setProviderControls({ kyc: "REVIEW" });
    await mockApi.submitKyc({ documentType: "PASSPORT", document: new Blob(["document"]), selfie: new Blob(["selfie"]) });
    expect((await slip(300)).limit).toEqual({ allowed: false, reason: "KYC_IN_REVIEW", tierNeeded: "STANDARD", message: "Your identity check is in progress. You can send this amount once it is approved." });
  });
});

describe("the transfer state machine", () => {
  it("card SUCCESS: paid in after one step, then converting, settling, paying out and completed", async () => {
    freezeClock();
    const { transfer, startedAt } = await sendToAda();
    expect(transfer).toMatchObject({ status: "CREATED", channel: "CLASSIC", estimatedArrival: "Within 5 minutes", canCancel: false, canRepeat: false, issue: null, refund: null });
    expect(transfer.timeline.map((step) => step.status)).toEqual(["CURRENT", "UPCOMING", "UPCOMING", "UPCOMING", "UPCOMING"]);
    const seen: string[] = [];
    for (let offset = 0; offset <= 6 * STEP; offset += STEP) seen.push((await statusAt(transfer.id, startedAt, offset)).status);
    expect(seen).toEqual(["CREATED", "PAID_IN", "CONVERTING", "SETTLING", "PAYING_OUT", "COMPLETED", "COMPLETED"]);
    const settling = await statusAt(transfer.id, startedAt, 3 * STEP);
    expect(settling.timeline.map((step) => [step.state, step.status, step.at !== null])).toEqual([
      ["PAID_IN", "DONE", true], ["CONVERTING", "DONE", true], ["SETTLING", "CURRENT", true], ["PAYING_OUT", "UPCOMING", false], ["COMPLETED", "UPCOMING", false],
    ]);
    const done = await statusAt(transfer.id, startedAt, 5 * STEP);
    expect(done).toMatchObject({ estimatedArrival: null, canRepeat: true, trackingUrl: `/transactions/${transfer.id}` });
    expect(done.timeline.every((step) => step.status === "DONE" && step.at)).toBe(true);
    // The receipt to the sender and the notice to the recipient go to the outbox.
    expect(outboxMessages().filter((message) => message.transferId === transfer.id).map((message) => message.channel).sort()).toEqual(["EMAIL", "SMS"]);
    expect((await mockApi.getNotifications())[0]).toMatchObject({ kind: "TRANSFER", title: "Transfer complete", href: `/transactions/${transfer.id}` });
    expect(amlResult(transfer.id).status).toBe("APPROVED");
    expectBalancedJournal(transfer.id, ["Pay-in by card, Visa ending 4242", "Transfer fee", "Conversion GBP to NGN", "Settlement in USDC (simulated)", "Payout to Ada Example"]);
    expect(providerCalls(transfer.id).map((call) => call.operation)).toEqual(["charge", "screen", "convert", "settle", "payout.submit", "payout.webhook", "email.receipt", "sms.recipient"]);
  });

  it("card DECLINE fails with nothing charged and no refund", async () => {
    freezeClock();
    const { transfer, startedAt } = await sendToAda({ controls: { cardCharge: "DECLINE" } });
    const failed = await statusAt(transfer.id, startedAt, STEP);
    expect(failed).toMatchObject({ status: "FAILED", refund: null, canRepeat: true, issue: { code: "CARD_DECLINED", message: "Your card was declined, so nothing was charged." } });
    expect(failed.timeline.map((step) => step.status)).toEqual(["FAILED", "UPCOMING", "UPCOMING", "UPCOMING", "UPCOMING"]);
    expect(journalLines(transfer.id)).toEqual([]);
  });

  it("card TIMEOUT fails after three steps; DELAYED is paid in after four", async () => {
    freezeClock();
    const timeout = await sendToAda({ controls: { cardCharge: "TIMEOUT" } });
    expect((await statusAt(timeout.transfer.id, timeout.startedAt, 2 * STEP)).status).toBe("CREATED");
    expect(await statusAt(timeout.transfer.id, timeout.startedAt, 3 * STEP)).toMatchObject({ status: "FAILED", issue: { code: "PAYIN_TIMEOUT" } });
    vi.setSystemTime(timeout.startedAt);
    const delayed = await sendToAda({ controls: { cardCharge: "DELAYED" } });
    expect((await statusAt(delayed.transfer.id, delayed.startedAt, 3 * STEP)).status).toBe("CREATED");
    expect((await statusAt(delayed.transfer.id, delayed.startedAt, 4 * STEP)).status).toBe("PAID_IN");
    expect((await statusAt(delayed.transfer.id, delayed.startedAt, 8 * STEP)).status).toBe("COMPLETED");
  });

  it("a demo card's own outcome wins over the controls", async () => {
    freezeClock();
    const card = await mockApi.addPaymentMethod({ type: "CARD", providerToken: "tok_demo_0002" });
    const { transfer, startedAt } = await sendToAda({ method: card.id, controls: { cardCharge: "SUCCESS" } });
    expect((await statusAt(transfer.id, startedAt, STEP)).issue?.code).toBe("CARD_DECLINED");
  });

  it("bank transfer waits for the payment with its details, follows CONFIRM, DELAYED or NEVER, and can be cancelled while waiting", async () => {
    freezeClock();
    const confirm = await sendToAda({ method: "pm_2" });
    expect(confirm.transfer).toMatchObject({ status: "AWAITING_PAYMENT", canCancel: true, estimatedArrival: "Within 5 minutes of your payment arriving" });
    expect(confirm.transfer.bankTransfer).toEqual({ payee: "Remi Boost (Simulated)", sortCode: "00-99-42", accountNumber: "40418822", reference: expect.stringMatching(/^RB-[0-9A-Z]{5}$/), amount: { amount: 50, currency: "GBP" } });
    expect(await statusAt(confirm.transfer.id, confirm.startedAt, 2 * STEP)).toMatchObject({ status: "PAID_IN", bankTransfer: null, canCancel: false });
    expect((await statusAt(confirm.transfer.id, confirm.startedAt, 6 * STEP)).status).toBe("COMPLETED");
    expectBalancedJournal(confirm.transfer.id, ["Pay-in by bank transfer", "Transfer fee", "Conversion GBP to NGN", "Settlement in USDC (simulated)", "Payout to Ada Example"]);

    vi.setSystemTime(confirm.startedAt);
    const delayed = await sendToAda({ method: "pm_2", controls: { bankTransfer: "DELAYED" } });
    expect((await statusAt(delayed.transfer.id, delayed.startedAt, 5 * STEP)).status).toBe("AWAITING_PAYMENT");
    expect((await statusAt(delayed.transfer.id, delayed.startedAt, 6 * STEP)).status).toBe("PAID_IN");

    vi.setSystemTime(confirm.startedAt);
    const never = await sendToAda({ method: "pm_2", controls: { bankTransfer: "NEVER" } });
    expect((await statusAt(never.transfer.id, never.startedAt, 60 * STEP)).status).toBe("AWAITING_PAYMENT");
    const cancelled = await mockApi.cancelTransfer(never.transfer.id);
    expect(cancelled.status).toBe("CANCELLED");
    expect(await mockApi.getTransfer(never.transfer.id)).toMatchObject({ status: "CANCELLED", canCancel: false, canRepeat: true });
    await expect(mockApi.cancelTransfer(never.transfer.id)).rejects.toMatchObject({ status: 409 });

    // Cancelling drops what was still to come.
    vi.setSystemTime(confirm.startedAt);
    const early = await sendToAda({ method: "pm_2", controls: { bankTransfer: "CONFIRM" } });
    await mockApi.cancelTransfer(early.transfer.id);
    expect((await statusAt(early.transfer.id, early.startedAt, 10 * STEP)).status).toBe("CANCELLED");
    expect(providerCalls(early.transfer.id)).toEqual([]);
  });

  it("AML REVIEW holds the transfer until an admin decision: approve continues, block refunds", async () => {
    freezeClock();
    const held = await sendToAda({ controls: { aml: "REVIEW" } });
    const review = await statusAt(held.transfer.id, held.startedAt, 30 * STEP);
    expect(review).toMatchObject({ status: "UNDER_REVIEW", issue: { code: "AML_REVIEW" }, estimatedArrival: null });
    expect(review.timeline.map((step) => step.status)).toEqual(["DONE", "UPCOMING", "UPCOMING", "UPCOMING", "UPCOMING"]);
    expect(amlResult(held.transfer.id).status).toBe("REVIEW");
    decideReview(held.transfer.id, "APPROVE");
    const decidedAt = Date.now();
    expect((await statusAt(held.transfer.id, decidedAt, 0)).status).toBe("CONVERTING");
    expect((await statusAt(held.transfer.id, decidedAt, 3 * STEP)).status).toBe("COMPLETED");
    expect(amlResult(held.transfer.id).status).toBe("APPROVED");
    expect(() => decideReview(held.transfer.id, "BLOCK")).toThrow(ApiError);

    vi.setSystemTime(held.startedAt);
    const blocked = await sendToAda({ controls: { aml: "REVIEW" } });
    vi.setSystemTime(blocked.startedAt + 3 * STEP);
    decideReview(blocked.transfer.id, "BLOCK");
    const refundAt = Date.now();
    expect(await statusAt(blocked.transfer.id, refundAt, 0)).toMatchObject({ status: "REFUNDED", issue: { code: "AML_BLOCKED" }, refund: { status: "PENDING", amount: { amount: 50, currency: "GBP" }, destination: "Visa ending 4242" } });
    expect((await statusAt(blocked.transfer.id, refundAt, STEP)).refund?.status).toBe("COMPLETED");
    expectBalancedJournal(blocked.transfer.id, ["Pay-in by card, Visa ending 4242", "Refund: Pay-in by card, Visa ending 4242"]);
  });

  it("AML BLOCK refunds straight after pay-in", async () => {
    freezeClock();
    const { transfer, startedAt } = await sendToAda({ controls: { aml: "BLOCK" } });
    const refunded = await statusAt(transfer.id, startedAt, 2 * STEP);
    expect(refunded).toMatchObject({ status: "REFUNDED", issue: { code: "AML_BLOCKED" }, refund: { status: "PENDING" } });
    expect(refunded.timeline.map((step) => step.status)).toEqual(["DONE", "FAILED", "UPCOMING", "UPCOMING", "UPCOMING"]);
    expect((await statusAt(transfer.id, startedAt, 3 * STEP)).refund?.status).toBe("COMPLETED");
    expect(amlResult(transfer.id).status).toBe("BLOCKED");
  });

  it("payout FAIL and TIMEOUT refund the payment back to the payment method", async () => {
    freezeClock();
    for (const [payout, code] of [["FAIL", "PAYOUT_FAILED"], ["TIMEOUT", "PROVIDER_TIMEOUT"]] as const) {
      const { transfer, startedAt } = await sendToAda({ controls: { payout } });
      const pending = await statusAt(transfer.id, startedAt, 5 * STEP);
      expect(pending).toMatchObject({ status: "REFUNDED", issue: { code }, refund: { status: "PENDING" }, canRepeat: true });
      expect(pending.timeline.map((step) => step.status)).toEqual(["DONE", "DONE", "DONE", "FAILED", "UPCOMING"]);
      expect((await statusAt(transfer.id, startedAt, 6 * STEP)).refund?.status).toBe("COMPLETED");
      expectBalancedJournal(transfer.id, [
        "Pay-in by card, Visa ending 4242", "Transfer fee", "Conversion GBP to NGN", "Settlement in USDC (simulated)",
        "Refund: Settlement in USDC (simulated)", "Refund: Conversion GBP to NGN", "Refund: Transfer fee", "Refund: Pay-in by card, Visa ending 4242",
      ]);
      expect(outboxMessages().filter((message) => message.transferId === transfer.id)).toEqual([]);
      vi.setSystemTime(startedAt);
    }
  });

  it("calls back on each state change until unsubscribed", async () => {
    freezeClock();
    const { transfer, startedAt } = await sendToAda();
    const seen: string[] = [];
    const stop = mockApi.subscribeTransfer(transfer.id, (update) => seen.push(update.status));
    await wait(50);
    vi.setSystemTime(startedAt + STEP);
    await wait(600);
    vi.setSystemTime(startedAt + 2 * STEP);
    await wait(600);
    stop();
    vi.setSystemTime(startedAt + 5 * STEP);
    await wait(600);
    expect(seen).toEqual(["CREATED", "PAID_IN", "CONVERTING"]);
  });
});

function expectBalancedJournal(transferId: string, memos: string[]) {
  const lines = journalLines(transferId);
  const entries = [...new Set(lines.map((line) => line.entryId))];
  expect(entries.map((entry) => lines.find((line) => line.entryId === entry)!.memo)).toEqual(memos);
  for (const entry of entries) {
    for (const currency of new Set(lines.filter((line) => line.entryId === entry).map((line) => line.currency))) {
      const own = lines.filter((line) => line.entryId === entry && line.currency === currency);
      expect(own.reduce((sum, line) => sum + line.debit, 0), `${entry} ${currency}`).toBeCloseTo(own.reduce((sum, line) => sum + line.credit, 0), 2);
    }
  }
  // The transit accounts come back to zero once the transfer has ended.
  const net = new Map<string, number>();
  for (const line of lines) net.set(`${line.account} ${line.currency}`, (net.get(`${line.account} ${line.currency}`) ?? 0) + line.debit - line.credit);
  for (const [account, value] of net) if (account.startsWith("Transit")) expect(value, account).toBeCloseTo(0, 2);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("activity, history and receipts", () => {
  it("derives the activity list from transfers and pages it five at a time", async () => {
    const first = await mockApi.getActivities();
    expect(first.items.map((item) => [item.title, item.status, item.primaryAmount.amount, item.channel])).toEqual([
      ["Ada Example", "COMPLETED", 120, "REMI"], ["Bisi Example", "COMPLETED", 300, "CLASSIC"], ["Chidi Sample", "REFUNDED", 80, "CLASSIC"],
      ["Michael Example", "COMPLETED", 150, "CLASSIC"], ["Kofi Demo", "COMPLETED", 50, "CLASSIC"],
    ]);
    expect(first.items[0]!.reference).toBe("School fees");
    const second = await mockApi.getActivities({ cursor: first.nextCursor });
    expect(second.items).toHaveLength(5);
    expect(second.nextCursor).toBeNull();
    expect(new Set([...first.items, ...second.items].map((item) => item.id)).size).toBe(10);
    expect((await mockApi.getTransfer(first.items[2]!.id)).issue?.code).toBe("PAYOUT_FAILED");
  });
  it("searches titles and references, and filters by status and currency", async () => {
    expect((await mockApi.getActivities({ search: "school", size: 50 })).items.map((item) => item.reference)).toEqual(["School fees"]);
    expect((await mockApi.getActivities({ statuses: ["REFUNDED"], size: 50 })).items.map((item) => item.title)).toEqual(["Chidi Sample"]);
    expect((await mockApi.getActivities({ currency: "GHS", size: 50 })).items.map((item) => item.title)).toEqual(["Kofi Demo"]);
    expect((await mockApi.getActivities({ currency: "USD", size: 50 })).items.map((item) => item.title)).toEqual(["Michael Example", "Ada Example", "Michael Example"]);
  });
  it("issues a receipt with a number, a share link and no PDF", async () => {
    const receipt = await mockApi.getReceipt("trf_1");
    expect(receipt).toMatchObject({ transferId: "trf_1", senderName: "Tola Sample", status: "COMPLETED", shareUrl: "/transactions/trf_1/receipt", pdfUrl: null, paymentMethodLabel: "Visa ending 4242" });
    expect(receipt.number).toMatch(/^RB-\d{4}-\d{6}$/);
    expect(receipt.fee).toEqual({ amount: 0.84, currency: "GBP" });
    await expect(mockApi.getReceipt("nope")).rejects.toMatchObject({ status: 404 });
  });
  it("repeats a transfer as a new slip with the same recipient, amount and payment method", async () => {
    const intent = await mockApi.repeatTransfer("trf_2");
    expect(intent).toMatchObject({ status: "OPEN", recipient: { id: "rcp_3" }, charge: { amount: 300, currency: "GBP" }, paymentMethod: { id: "pm_1" }, transferId: null });
    await expect(mockApi.repeatTransfer("nope")).rejects.toMatchObject({ status: 404 });
  });
  it("cancels only a transfer waiting for its payment", async () => {
    await expect(mockApi.cancelTransfer("trf_1")).rejects.toMatchObject({ status: 409 });
    await expect(mockApi.getTransfer("nope")).rejects.toMatchObject({ status: 404, message: "Transfer was not found." });
  });
});

describe("KYC", () => {
  it("is in review after submitting, then follows the control after the delay", async () => {
    freezeClock();
    await mockApi.logout();
    await register("kyc@example.com");
    for (const [outcome, tier, status] of [["APPROVE", "STANDARD", "APPROVED"], ["REJECT", "BASIC", "REJECTED"]] as const) {
      setProviderControls({ kyc: outcome, kycDelaySeconds: 6 });
      if (outcome === "REJECT") { await mockApi.logout(); await register("kyc.reject@example.com"); }
      const submitted = await mockApi.submitKyc({ documentType: "DRIVING_LICENCE", document: new Blob(["d"]), selfie: new Blob(["s"]) });
      expect(submitted).toMatchObject({ tier: "BASIC", status: "IN_REVIEW", rejectionReason: null });
      await expect(mockApi.submitKyc({ documentType: "PASSPORT", document: new Blob(["d"]), selfie: new Blob(["s"]) })).rejects.toMatchObject({ status: 409 });
      advance(5999);
      expect((await mockApi.getKyc()).status).toBe("IN_REVIEW");
      expect((await mockApi.getNotifications()).filter((item) => item.kind === "KYC")).toEqual([]);
      advance(1);
      const decided = await mockApi.getKyc();
      expect(decided).toMatchObject({ tier, status });
      expect(decided.rejectionReason === null).toBe(outcome === "APPROVE");
      expect((await mockApi.getNotifications())[0]).toMatchObject({ kind: "KYC" });
    }
    // A rejected check can be tried again.
    setProviderControls({ kyc: "APPROVE", kycDelaySeconds: 0 });
    await mockApi.submitKyc({ documentType: "NATIONAL_ID", document: new Blob(["d"]), selfie: new Blob(["s"]) });
    expect(await mockApi.getKyc()).toMatchObject({ tier: "STANDARD", status: "APPROVED", next: null });
  });
  it("stays in review with REVIEW, and refuses a submission without photos", async () => {
    freezeClock();
    await mockApi.logout();
    await register("kyc.review@example.com");
    setProviderControls({ kyc: "REVIEW" });
    await expect(mockApi.submitKyc({ documentType: "PASSPORT", document: new Blob([]), selfie: new Blob(["s"]) })).rejects.toMatchObject({ status: 422 });
    await mockApi.submitKyc({ documentType: "PASSPORT", document: new Blob(["d"]), selfie: new Blob(["s"]) });
    advance(60 * 60_000);
    expect((await mockApi.getKyc()).status).toBe("IN_REVIEW");
  });
});

describe("security, onboarding, profile and notifications", () => {
  it("the demo user has a PIN, an authenticator and onboarding done", async () => {
    expect(await mockApi.getSecurity()).toEqual({ pinSet: true, pinLocked: false, mfa: { enabled: true, recoveryCodesRemaining: 8 }, mfaThreshold: { amount: 100, currency: "USD" } });
    expect((await mockApi.getOnboarding()).steps.every((step) => step.done)).toBe(true);
    expect(await mockApi.getProfile()).toEqual({ name: "Tola Sample", email: "sample.user@example.com", phone: "+44 •••• 0123", country: "GB", preferences: { emailReceipts: true, recipientNotice: "SMS", productNews: false } });
    expect((await mockApi.updatePreferences({ recipientNotice: "BOTH" })).preferences.recipientNotice).toBe("BOTH");
  });
  it("a new user sets a PIN, turns on an authenticator or skips it, and meets Remi", async () => {
    await mockApi.logout();
    await register("setup@example.com");
    expect(await mockApi.getSecurity()).toMatchObject({ pinSet: false, mfa: { enabled: false } });
    expect((await mockApi.getOnboarding()).steps).toEqual([
      { step: "SET_PIN", done: false, required: true }, { step: "ENABLE_MFA", done: false, required: false },
      { step: "KYC_INTRO", done: false, required: false }, { step: "MEET_REMI", done: false, required: false },
    ]);
    await expect(mockApi.completeOnboardingStep("SET_PIN")).rejects.toMatchObject({ status: 409 });
    await expect(mockApi.setPin("12")).rejects.toMatchObject({ status: 422 });
    expect((await mockApi.setPin("123456")).pinSet).toBe(true);
    await expect(mockApi.confirmMfaEnrolment(mockDemo.code)).rejects.toMatchObject({ status: 409 });
    const enrolment = await mockApi.startMfaEnrolment();
    expect(enrolment.secret).toMatch(/^[A-Z2-7]+$/);
    expect(enrolment.otpauthUri).toMatch(/^otpauth:\/\/totp\/Remi:setup%40example\.com\?secret=[A-Z2-7]+&issuer=Remi/);
    await expect(mockApi.confirmMfaEnrolment("000000")).rejects.toMatchObject({ status: 422 });
    expect((await mockApi.confirmMfaEnrolment(mockDemo.code)).recoveryCodes).toHaveLength(8);
    await mockApi.completeOnboardingStep("MEET_REMI");
    expect((await mockApi.getOnboarding()).steps.map((step) => step.done)).toEqual([true, true, false, true]);
    const notifications = await mockApi.getNotifications();
    expect(notifications.map((item) => item.title)).toEqual(expect.arrayContaining(["Your PIN is set", "Authenticator app turned on"]));
    await mockApi.markNotificationsRead([notifications[0]!.id]);
    expect((await mockApi.getNotifications()).filter((item) => !item.read)).toHaveLength(notifications.length - 1);
    await mockApi.markNotificationsRead();
    expect((await mockApi.getNotifications()).every((item) => item.read)).toBe(true);
  });
  it("seeds a few notifications with links", async () => {
    const notifications = await mockApi.getNotifications();
    expect(notifications.length).toBeGreaterThan(3);
    expect(notifications.every((item) => item.href?.startsWith("/"))).toBe(true);
    expect(new Set(notifications.map((item) => item.kind))).toEqual(new Set(["TRANSFER", "SECURITY", "KYC"]));
  });
});

describe("Remi threads", () => {
  it("seeds a past conversation that paid Ada with a slip, a timeline and a receipt", async () => {
    const [thread] = await mockApi.getThreads();
    const detail = await mockApi.getThread(thread!.id);
    const cards = detail.messages.flatMap((message) => message.parts.flatMap((part) => (part.type === "CARD" ? [part.card.kind] : [])));
    expect(cards).toEqual(["PAYMENT_SLIP", "STATUS_TIMELINE", "RECEIPT"]);
    expect((await mockApi.getPaymentIntent("int_1"))).toMatchObject({ status: "CONFIRMED", transferId: "trf_1", channel: "REMI", threadId: "thr_1" });
    expect((await mockApi.getTransfer("trf_1")).channel).toBe("REMI");
  });
  it("creates threads, searches them and answers with the demo agent", async () => {
    const thread = await mockApi.createThread();
    expect(thread).toMatchObject({ title: "New conversation", messages: [] });
    const events = [];
    for await (const event of mockApi.sendAgentMessage({ threadId: thread.id, text: "What can you do?" })) events.push(event);
    // Streamed text first, cards as they come, the stored message last (mock-agent.test.ts covers the replies).
    const types = events.map((event) => event.type);
    expect(types[0]).toBe("TEXT");
    expect(types.at(-1)).toBe("DONE");
    expect(types.slice(0, -1).every((type) => type === "TEXT" || type === "CARD")).toBe(true);
    const stored = await mockApi.getThread(thread.id);
    expect(stored.messages.map((message) => message.role)).toEqual(["USER", "REMI"]);
    expect(stored.title).toBe("What can you do?");
    expect((await mockApi.getThreads("ada")).map((item) => item.id)).toEqual(["thr_1"]);
    expect((await mockApi.getThreads())[0]!.id).toBe(thread.id);
  });
  it("reports the agent's availability from the control and falls back when it is off", async () => {
    expect(await mockApi.getAgentStatus()).toEqual({ available: true, suggestions: ["Send £200 to Ada", "What's the rate to NGN today?", "Where's my last transfer?", "Repeat my last payment"] });
    setProviderControls({ agentAvailable: false } satisfies Partial<ProviderControls>);
    expect((await mockApi.getAgentStatus()).available).toBe(false);
    const thread = await mockApi.createThread();
    const events = [];
    for await (const event of mockApi.sendAgentMessage({ threadId: thread.id, text: "Hello" })) events.push(event);
    expect(events).toEqual([{ type: "ERROR", message: expect.any(String), fallback: true }]);
  });
});

describe("expiry is never confirmed", () => {
  it("answers 410 for an expired slip, which isExpiredQuote recognises", async () => {
    freezeClock();
    const intent = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: 20, channel: "CLASSIC" });
    advance(30_000);
    const reason = await refusal(mockApi.confirmPaymentIntent({ intentId: intent.id, confirmationHash: intent.confirmationHash, pin: mockDemo.pin }));
    expect(isExpiredQuote(reason)).toBe(true);
    const fresh = await mockApi.refreshPaymentIntent(intent.id);
    expect(fresh.status).toBe("OPEN");
    expect(fresh.quote.rate).toBeCloseTo(2000 * 0.999, 6);
    expect((await mockApi.confirmPaymentIntent({ intentId: fresh.id, confirmationHash: fresh.confirmationHash, pin: mockDemo.pin })).rate).toBeCloseTo(1998, 6);
  });
});

/** Signs up through both codes. The new account is then signed in. */
async function register(email: string) {
  const first = await mockApi.register({ name: "New Person", email, phone: "+447700900456", country: "GB", password: "long-enough-1" });
  if (first.status !== "CHALLENGE") throw new Error("expected the email code");
  const second = await mockApi.completeChallenge({ challengeId: first.challengeId, code: mockDemo.code });
  if (second.status !== "CHALLENGE") throw new Error("expected the phone code");
  const done = await mockApi.completeChallenge({ challengeId: second.challengeId, code: mockDemo.code });
  if (done.status !== "AUTHENTICATED") throw new Error("expected to be signed in");
  return done;
}
