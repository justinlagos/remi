import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { DEFAULT_PROVIDER_CONTROLS } from "@/components/admin/controls";
import {
  AdminChallenge, AdminConversation, AdminConversationDetail, AdminSession, AdminTransaction, AdminTransactionDetail, AdminUser,
  OutboxMessage, ProviderControls, type JournalLine,
} from "./admin";
import { REPLAY_OPERATION, adminMockApi, adminMockDemo } from "./admin-mock";
import { mockApi, mockDemo } from "./mock";
import { DEFAULT_CONTROLS, resetMockStore, setProviderControls, storeTransfers } from "./mock-store";
import { ApiError, AuthApiError } from "./types";

const STEP = 2000;
const admin = adminMockApi;

async function signIn() {
  const challenge = await admin.adminLogin({ email: adminMockDemo.email, password: adminMockDemo.password });
  return admin.completeAdminLogin({ challengeId: challenge.challengeId, code: adminMockDemo.code });
}

/** Fakes only Date, so the schedule can be read at any moment while the mock still answers. */
function freezeClock(at = Date.parse("2026-12-15T12:00:00Z")) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at);
  resetMockStore();
  return at;
}
const advance = (ms: number) => vi.setSystemTime(Date.now() + ms);

/** Sends to Ada as the customer (50 GBP by the default card unless told otherwise). */
async function send(options: { amount?: number; method?: string; controls?: Partial<ProviderControls> } = {}) {
  if (options.controls) setProviderControls(options.controls);
  const intent = await mockApi.createPaymentIntent({ recipientId: "rcp_1", sourceCurrency: "GBP", sourceAmount: options.amount ?? 50, paymentMethodId: options.method, channel: "CLASSIC" });
  const transfer = await mockApi.confirmPaymentIntent({ intentId: intent.id, confirmationHash: intent.confirmationHash, pin: mockDemo.pin, mfaCode: intent.requiresMfa ? mockDemo.code : undefined });
  setProviderControls(DEFAULT_CONTROLS);
  return transfer;
}

const cents = (value: number) => Math.round(value * 100);

/** Every entry's debits equal its credits in each currency, and so does the transfer as a whole. */
function expectBalanced(journal: JournalLine[], label: string) {
  const sums = new Map<string, number>();
  for (const line of journal) {
    for (const key of [`${line.entryId} ${line.currency}`, `total ${line.currency}`]) sums.set(key, (sums.get(key) ?? 0) + cents(line.debit) - cents(line.credit));
  }
  expect([...sums].filter(([, difference]) => difference !== 0), `${label} is out of balance`).toEqual([]);
}

beforeEach(async () => {
  resetMockStore();
  await signIn();
});
afterEach(() => { vi.useRealTimers(); });

describe("admin sign-in", () => {
  it("asks for the authenticator code after the password, and counts wrong codes down", async () => {
    await admin.adminLogout();
    await expect(admin.getAdminSession()).rejects.toMatchObject({ status: 401 });
    await expect(admin.getAdminTransactions()).rejects.toMatchObject({ status: 401 });

    const wrongPassword = await admin.adminLogin({ email: adminMockDemo.email, password: "nope" }).catch((error: unknown) => error);
    expect(wrongPassword).toBeInstanceOf(AuthApiError);
    expect(wrongPassword).toMatchObject({ status: 401 });
    await expect(admin.adminLogin({ email: "someone@example.com", password: adminMockDemo.password })).rejects.toMatchObject({ status: 401 });

    const challenge = AdminChallenge.parse(await admin.adminLogin({ email: " Admin@Remi.test ", password: adminMockDemo.password }));
    const wrongCode = await admin.completeAdminLogin({ challengeId: challenge.challengeId, code: "000000" }).catch((error: unknown) => error);
    expect(wrongCode).toMatchObject({ status: 422, info: { attemptsRemaining: 4 } });
    const session = AdminSession.parse(await admin.completeAdminLogin({ challengeId: challenge.challengeId, code: adminMockDemo.code }));
    expect(session).toEqual(AdminSession.parse(await admin.getAdminSession()));
    // A challenge is used once.
    await expect(admin.completeAdminLogin({ challengeId: challenge.challengeId, code: adminMockDemo.code })).rejects.toMatchObject({ status: 410 });
  });

  it("ends the challenge on the fifth wrong code", async () => {
    await admin.adminLogout();
    const { challengeId } = await admin.adminLogin({ email: adminMockDemo.email, password: adminMockDemo.password });
    for (const left of [4, 3, 2, 1]) {
      await expect(admin.completeAdminLogin({ challengeId, code: "111111" })).rejects.toMatchObject({ status: 422, info: { attemptsRemaining: left } });
    }
    await expect(admin.completeAdminLogin({ challengeId, code: "111111" })).rejects.toMatchObject({ status: 410 });
    await expect(admin.completeAdminLogin({ challengeId, code: adminMockDemo.code })).rejects.toMatchObject({ status: 410 });
    await expect(admin.getAdminSession()).rejects.toMatchObject({ status: 401 });
  });
});

describe("admin mock matches the contract", () => {
  it("returns valid shapes from every endpoint", async () => {
    const users = z.array(AdminUser).parse(await admin.getAdminUsers());
    expect(users.map((user) => user.name)).toContain("Tola Sample");
    const list = z.array(AdminTransaction).parse(await admin.getAdminTransactions());
    expect(list).toHaveLength(10);
    AdminTransactionDetail.parse(await admin.getAdminTransaction(list[0]!.id));
    const threads = z.array(AdminConversation).parse(await admin.getConversations());
    AdminConversationDetail.parse(await admin.getConversation(threads[0]!.id));
    expect(z.array(OutboxMessage).parse(await admin.getOutbox()).length).toBeGreaterThan(0);
    ProviderControls.parse(await admin.getProviderControls());
    AdminTransactionDetail.parse(await admin.replayWebhook(list[0]!.id));
  });

  it("answers 404 for a transfer or conversation it does not have", async () => {
    await expect(admin.getAdminTransaction("trf_missing")).rejects.toMatchObject({ status: 404 });
    await expect(admin.getConversation("thr_missing")).rejects.toMatchObject({ status: 404 });
    await expect(admin.replayWebhook("trf_missing")).rejects.toMatchObject({ status: 404 });
  });
});

describe("users", () => {
  it("lists tier, KYC status and this month's use, and searches name and email", async () => {
    const [tola] = await admin.getAdminUsers("sample.user");
    expect(tola).toMatchObject({ id: "usr_1", name: "Tola Sample", country: "GB", kycTier: "STANDARD", kycStatus: "APPROVED" });
    expect(tola!.transfersThisMonth.currency).toBe("USD");
    expect(await admin.getAdminUsers("nobody")).toEqual([]);
  });
});

describe("transactions", () => {
  it("filters by status, AML and search, newest first", async () => {
    const all = await admin.getAdminTransactions();
    expect(all.map((item) => item.createdAt)).toEqual([...all].map((item) => item.createdAt).sort().reverse());
    expect((await admin.getAdminTransactions({ statuses: ["REFUNDED"] })).map((item) => item.recipientName)).toEqual(["Chidi Sample"]);
    expect((await admin.getAdminTransactions({ aml: ["APPROVED"] })).length).toBe(10);
    expect(await admin.getAdminTransactions({ aml: ["REVIEW"] })).toEqual([]);
    expect((await admin.getAdminTransactions({ search: "school" })).map((item) => item.id)).toEqual(["trf_1"]);
    expect((await admin.getAdminTransactions({ search: "kofi" })).every((item) => item.recipientName === "Kofi Demo")).toBe(true);
  });

  it("gives the provider trace oldest first, the journal and the AML result", async () => {
    const detail = await admin.getAdminTransaction("trf_1");
    expect(detail.summary).toMatchObject({ id: "trf_1", userName: "Tola Sample", recipientName: "Ada Example", status: "COMPLETED", channel: "REMI", aml: "APPROVED" });
    expect(detail.transfer.id).toBe("trf_1");
    expect(detail.providerTrace.map((call) => call.operation)).toEqual(["charge", "screen", "convert", "settle", "payout.submit", "payout.webhook", "email.receipt", "sms.recipient"]);
    expect(detail.aml).toEqual({ status: "APPROVED", score: 12, reasons: [] });
  });
});

describe("the journal", () => {
  it("balances per currency for every seeded transfer", async () => {
    for (const transfer of await admin.getAdminTransactions()) {
      const { journal } = await admin.getAdminTransaction(transfer.id);
      expectBalanced(journal, transfer.id);
      if (transfer.status === "COMPLETED" || transfer.status === "REFUNDED") expect(journal.length).toBeGreaterThan(0);
    }
  });

  it("balances per currency for new transfers with every provider outcome, once their schedules have run", async () => {
    freezeClock();
    await signIn();
    const outcomes: Array<{ method?: string; controls: Partial<ProviderControls> }> = [
      { controls: {} }, { controls: { cardCharge: "DECLINE" } }, { controls: { cardCharge: "TIMEOUT" } }, { controls: { cardCharge: "DELAYED" } },
      { method: "pm_2", controls: { bankTransfer: "CONFIRM" } }, { method: "pm_2", controls: { bankTransfer: "DELAYED" } },
      { controls: { aml: "BLOCK" } }, { controls: { payout: "FAIL" } }, { controls: { payout: "TIMEOUT" } }, { method: "pm_2", controls: { payout: "FAIL" } },
    ];
    const ids: string[] = [];
    for (const outcome of outcomes) ids.push((await send(outcome)).id);
    for (let elapsed = 0; elapsed <= 12 * STEP; elapsed += STEP) {
      for (const id of ids) expectBalanced((await admin.getAdminTransaction(id)).journal, `${id} after ${elapsed} ms`);
      advance(STEP);
    }
    const finished = await Promise.all(ids.map((id) => admin.getAdminTransaction(id)));
    expect(finished.map((detail) => detail.summary.status)).toEqual([
      "COMPLETED", "FAILED", "FAILED", "COMPLETED", "COMPLETED", "COMPLETED", "REFUNDED", "REFUNDED", "REFUNDED", "REFUNDED",
    ]);
    expect(finished.filter((detail) => detail.summary.status === "FAILED").every((detail) => detail.journal.length === 0)).toBe(true);
    expect(storeTransfers().length).toBe(10 + ids.length);
  });
});

describe("review decisions", () => {
  it("approve converts and pays out from now; the journal still balances", async () => {
    freezeClock();
    await signIn();
    const held = await send({ controls: { aml: "REVIEW" } });
    advance(3 * STEP);
    expect(await admin.getAdminTransactions({ aml: ["REVIEW"] })).toHaveLength(1);
    const review = await admin.getAdminTransaction(held.id);
    expect(review.summary).toMatchObject({ status: "UNDER_REVIEW", aml: "REVIEW" });
    expect(review.aml.reasons.length).toBeGreaterThan(0);

    const approved = await admin.decideReview(held.id, "APPROVE");
    expect(approved.summary).toMatchObject({ status: "CONVERTING", aml: "APPROVED" });
    expect(approved.aml.reasons).toEqual(["Approved after a manual review."]);
    advance(3 * STEP);
    const done = await admin.getAdminTransaction(held.id);
    expect(done.summary.status).toBe("COMPLETED");
    expectBalanced(done.journal, held.id);
    await expect(admin.decideReview(held.id, "BLOCK")).rejects.toMatchObject({ status: 409 });
  });

  it("block refunds the payment and reverses what was posted", async () => {
    freezeClock();
    await signIn();
    const held = await send({ controls: { aml: "REVIEW" } });
    advance(3 * STEP);
    const blocked = await admin.decideReview(held.id, "BLOCK");
    expect(blocked.summary).toMatchObject({ status: "REFUNDED", aml: "BLOCKED" });
    expect(blocked.transfer.refund?.status).toBe("PENDING");
    advance(STEP);
    const refunded = await admin.getAdminTransaction(held.id);
    expect(refunded.transfer.refund?.status).toBe("COMPLETED");
    expect(refunded.journal.map((line) => line.memo)).toContain("Refund: Pay-in by card, Visa ending 4242");
    expectBalanced(refunded.journal, held.id);
    expect(refunded.providerTrace.at(-1)).toMatchObject({ operation: "refund", outcome: "OK" });
  });

  it("refuses a decision on a transfer that is not under review", async () => {
    await expect(admin.decideReview("trf_1", "APPROVE")).rejects.toMatchObject({ status: 409 });
    await expect(admin.decideReview("trf_missing", "APPROVE")).rejects.toMatchObject({ status: 404 });
  });
});

describe("provider controls", () => {
  it("start at the defaults the Providers screen resets to", async () => {
    expect(await admin.getProviderControls()).toEqual(DEFAULT_CONTROLS);
    expect(DEFAULT_PROVIDER_CONTROLS).toEqual(DEFAULT_CONTROLS);
  });

  it("change only the fields sent, apply to the next transfer, and refuse values out of range", async () => {
    expect(await admin.setProviderControls({ aml: "REVIEW", stepSeconds: 1 })).toEqual({ ...DEFAULT_CONTROLS, aml: "REVIEW", stepSeconds: 1 });
    expect(await admin.getProviderControls()).toMatchObject({ aml: "REVIEW", stepSeconds: 1, payout: "SUCCESS" });
    await expect(admin.setProviderControls({ stepSeconds: 0 })).rejects.toBeInstanceOf(ApiError);
    await expect(admin.setProviderControls({ kycDelaySeconds: 500 })).rejects.toMatchObject({ status: 422 });
    await expect(admin.setProviderControls({ aml: "MAYBE" as never })).rejects.toMatchObject({ status: 422 });
    expect(await admin.setProviderControls(DEFAULT_PROVIDER_CONTROLS)).toEqual(DEFAULT_CONTROLS);
  });
});

describe("the outbox", () => {
  it("holds the sender's receipt and the recipient's text once a transfer completes, not before", async () => {
    freezeClock();
    await signIn();
    const before = (await admin.getOutbox()).length;
    const transfer = await send();
    advance(4 * STEP);
    expect((await admin.getOutbox()).filter((message) => message.transferId === transfer.id)).toEqual([]);
    advance(2 * STEP);
    const sent = (await admin.getOutbox()).filter((message) => message.transferId === transfer.id);
    expect(sent.map((message) => message.channel).sort()).toEqual(["EMAIL", "SMS"]);
    expect(sent.find((message) => message.channel === "EMAIL")).toMatchObject({ to: "sample.user@example.com", subject: expect.stringMatching(/^Your receipt RB-/) });
    expect(sent.find((message) => message.channel === "SMS")).toMatchObject({ subject: null, body: expect.stringContaining("Tola Sample sent you") });
    const outbox = await admin.getOutbox();
    expect(outbox).toHaveLength(before + 2);
    expect(outbox[0]!.transferId).toBe(transfer.id);
  });
});

describe("webhook replay", () => {
  it("records the replay and changes nothing else, however often it is sent", async () => {
    const before = await admin.getAdminTransaction("trf_1");
    const once = await admin.replayWebhook("trf_1");
    const twice = await admin.replayWebhook("trf_1");
    for (const after of [once, twice]) {
      expect(after.summary).toEqual(before.summary);
      expect(after.transfer).toEqual(before.transfer);
      expect(after.journal).toEqual(before.journal);
      expect(after.aml).toEqual(before.aml);
    }
    expect(twice.providerTrace.slice(0, before.providerTrace.length)).toEqual(before.providerTrace);
    const replays = twice.providerTrace.slice(before.providerTrace.length);
    expect(replays).toHaveLength(2);
    expect(replays.every((call) => call.operation === REPLAY_OPERATION && call.provider === "Payout partner (simulated)" && /Already processed/.test(call.detail))).toBe(true);
    expect((await admin.getOutbox()).filter((message) => message.transferId === "trf_1")).toHaveLength(2);
  });

  it("refuses a transfer with no provider webhook yet", async () => {
    freezeClock();
    await signIn();
    const waiting = await send({ method: "pm_2", controls: { bankTransfer: "NEVER" } });
    await expect(admin.replayWebhook(waiting.id)).rejects.toMatchObject({ status: 409 });
  });
});

describe("conversations", () => {
  it("lists every conversation with its user and turns, and searches the messages", async () => {
    const [seeded] = await admin.getConversations();
    expect(seeded).toMatchObject({ id: "thr_1", userName: "Tola Sample", title: "Send £120 to Ada for school fees", turns: 3 });
    expect(await admin.getConversations("school")).toHaveLength(1);
    expect(await admin.getConversations("receipt")).toHaveLength(1);
    expect(await admin.getConversations("nothing like this")).toEqual([]);
  });

  it("gives the transcript and each Remi turn's trace with its confirmation check", async () => {
    const detail = await admin.getConversation("thr_1");
    expect(detail.userName).toBe("Tola Sample");
    expect(detail.thread.messages.map((message) => message.role)).toEqual(["USER", "REMI", "REMI"]);
    expect(detail.traces.map((trace) => trace.messageId)).toEqual(["msg_2", "msg_3"]);
    expect(detail.traces[0]!.toolCalls.map((call) => call.name)).toEqual(["find_recipient", "create_payment_intent"]);
    expect(detail.traces[1]!.confirmationCheck).toMatchObject({ intentId: "int_1", match: true });
  });
});
