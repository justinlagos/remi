import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { mockApi } from "./mock";
import { Activity, ActivityPage, ApiError, Balance, HomeLayout, Quote, Recipient, Session, Transfer } from "./types";
// Add recipient (feature/recipients)
import { NameCheck, RecipientRequirements } from "./types";

/** The mock must obey the same contract the real backend is held to. */
describe("mock backend matches the contract", () => {
  it("returns valid shapes from every read endpoint", async () => {
    Session.parse(await mockApi.getSession());
    HomeLayout.parse(await mockApi.getHomeLayout());
    z.array(z.string().length(3)).parse(await mockApi.getCurrencies());
    const balances = z.array(Balance).parse(await mockApi.getBalances());
    Balance.parse(await mockApi.getBalance(balances[0]!.id));
    const page = ActivityPage.parse(await mockApi.getActivities());
    Activity.parse(await mockApi.getActivity(page.items[0]!.id));
    const recipients = z.array(Recipient).parse(await mockApi.getRecipients());
    Recipient.parse(await mockApi.getRecipient(recipients[0]!.id));
  });
});

describe("quotes", () => {
  it("takes the fee from the source amount", async () => {
    const quote = Quote.parse(await mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "NGN", sourceAmount: 100 }));
    expect(quote.fee.total).toBe(0.75);
    expect(quote.targetAmount).toBe(198500);
    expect(quote.fee.items.reduce((sum, item) => sum + item.amount, 0)).toBeCloseTo(quote.fee.total, 2);
  });
  it("works backwards from a target amount", async () => {
    const quote = await mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "NGN", targetAmount: 200000 });
    expect(quote.targetAmount).toBe(200000);
    expect(quote.sourceAmount).toBe(100.75);
  });
  it("rejects amounts that do not cover the fee", async () => {
    await expect(mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "EUR", sourceAmount: 0.2 })).rejects.toBeInstanceOf(ApiError);
  });
  it("rejects unknown currencies", async () => {
    await expect(mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "XXX", sourceAmount: 10 })).rejects.toMatchObject({ status: 422 });
  });
});

describe("transfers", () => {
  it("creates an unpaid transfer, lists it, cancels it once", async () => {
    const quote = await mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "EUR", sourceAmount: 50 });
    const transfer = Transfer.parse(await mockApi.createTransfer({ quoteId: quote.id, recipientId: "rcp_4", reference: " Rent " }));
    expect(transfer.status).toBe("AWAITING_PAYMENT");
    expect(transfer.reference).toBe("Rent");
    const awaiting = await mockApi.getActivities({ statuses: ["AWAITING_PAYMENT"] });
    expect(awaiting.items.map((item) => item.id)).toContain(transfer.id);
    const cancelled = await mockApi.cancelTransfer(transfer.id);
    expect(cancelled.status).toBe("CANCELLED");
    await expect(mockApi.cancelTransfer(transfer.id)).rejects.toMatchObject({ status: 409 });
  });
  it("refuses a transfer for an unknown quote", async () => {
    await expect(mockApi.createTransfer({ quoteId: "nope", recipientId: "rcp_1" })).rejects.toMatchObject({ status: 404 });
  });
});

describe("activity list", () => {
  it("pages without repeating items", async () => {
    const first = await mockApi.getActivities({ size: 3 });
    expect(first.items).toHaveLength(3);
    expect(first.nextCursor).not.toBeNull();
    const second = await mockApi.getActivities({ size: 3, cursor: first.nextCursor });
    const ids = new Set([...first.items, ...second.items].map((item) => item.id));
    expect(ids.size).toBe(first.items.length + second.items.length);
  });
  it("searches titles and references, and filters by status and currency", async () => {
    expect((await mockApi.getActivities({ search: "school", size: 50 })).items.every((item) => item.reference === "School fees")).toBe(true);
    expect((await mockApi.getActivities({ statuses: ["IN_PROGRESS"], size: 50 })).items.every((item) => item.status === "IN_PROGRESS")).toBe(true);
    expect((await mockApi.getActivities({ currency: "USD", size: 50 })).items.length).toBeGreaterThan(0);
  });
});

/* Add recipient (feature/recipients). Kept as one block at the end of the file. */
describe("recipient requirements", () => {
  it("describes a valid form for every currency the mock offers", async () => {
    for (const currency of await mockApi.getCurrencies()) {
      const requirements = RecipientRequirements.parse(await mockApi.getRecipientRequirements(currency));
      expect(requirements.currency).toBe(currency);
      expect(requirements.fields.length).toBeGreaterThan(0);
      for (const field of requirements.fields) {
        // Every pattern compiles and accepts its own example.
        if (field.pattern && field.example) expect(field.example).toMatch(new RegExp(`^(?:${field.pattern})$`));
        if (field.type === "select") expect(field.options?.length).toBeGreaterThan(0);
      }
    }
  });
  it("asks for the documented fields per currency", async () => {
    const keys = async (currency: string) => (await mockApi.getRecipientRequirements(currency)).fields.map((field) => field.key);
    expect(await keys("GBP")).toEqual(["sortCode", "accountNumber"]);
    expect(await keys("EUR")).toEqual(["iban"]);
    expect(await keys("USD")).toEqual(["routingNumber", "accountNumber"]);
    expect(await keys("NGN")).toEqual(["bankCode", "accountNumber"]);
  });
  it("asks for a name check for GBP only", async () => {
    expect((await mockApi.getRecipientRequirements("GBP")).nameCheck).toBe(true);
    for (const currency of ["EUR", "USD", "NGN"]) expect((await mockApi.getRecipientRequirements(currency)).nameCheck).toBe(false);
  });
  it("rejects a currency it has no form for", async () => {
    await expect(mockApi.getRecipientRequirements("XXX")).rejects.toMatchObject({ status: 422 });
  });
});

describe("recipient name check", () => {
  const gbp = (name: string) => ({ name, currency: "GBP", details: { sortCode: "000000", accountNumber: "00000000" } });
  it("returns each outcome for its documented trigger word", async () => {
    expect(NameCheck.parse(await mockApi.checkRecipientName(gbp("Fay Sample")))).toEqual({ status: "MATCH" });
    expect(NameCheck.parse(await mockApi.checkRecipientName(gbp("Close Sample")))).toEqual({ status: "CLOSE_MATCH", suggestedName: "Clara Sample" });
    expect(NameCheck.parse(await mockApi.checkRecipientName(gbp("WRONG Sample")))).toEqual({ status: "NO_MATCH" });
    expect(NameCheck.parse(await mockApi.checkRecipientName(gbp("Offline Sample")))).toEqual({ status: "UNAVAILABLE" });
  });
  it("refuses a check for a currency whose requirements do not ask for one", async () => {
    await expect(mockApi.checkRecipientName({ name: "Fay Sample", currency: "NGN", details: { bankCode: "test-bank", accountNumber: "0000000000" } })).rejects.toMatchObject({ status: 422 });
  });
  it("refuses details that break the published rules", async () => {
    await expect(mockApi.checkRecipientName({ name: "Fay Sample", currency: "GBP", details: { sortCode: "12", accountNumber: "00000000" } })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.checkRecipientName({ ...gbp("  ") })).rejects.toMatchObject({ status: 422 });
  });
});

describe("creating a recipient", () => {
  it("saves a GBP recipient and lists it afterwards", async () => {
    const created = Recipient.parse(await mockApi.createRecipient({ name: " Gus Sample ", currency: "GBP", details: { sortCode: "000000", accountNumber: "00001234" } }));
    expect(created).toMatchObject({ name: "Gus Sample", currency: "GBP", country: "GB", accountEnding: "1234" });
    const listed = z.array(Recipient).parse(await mockApi.getRecipients());
    expect(listed[0]).toEqual(created);
    expect(await mockApi.getRecipient(created.id)).toEqual(created);
    expect((await mockApi.getRecipients("gus")).map((recipient) => recipient.id)).toEqual([created.id]);
  });
  it("takes the bank name from the chosen bank for NGN", async () => {
    const created = Recipient.parse(await mockApi.createRecipient({ name: "Hana Sample", currency: "NGN", details: { bankCode: "test-bank", accountNumber: "0000005678" } }));
    expect(created).toMatchObject({ currency: "NGN", country: "NG", bankName: "Test Bank", accountEnding: "5678" });
  });
  it("refuses invalid details, unknown banks and unknown currencies", async () => {
    await expect(mockApi.createRecipient({ name: "Ivo Sample", currency: "GBP", details: { sortCode: "000000" } })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.createRecipient({ name: "Ivo Sample", currency: "NGN", details: { bankCode: "nope", accountNumber: "0000000000" } })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.createRecipient({ name: "Ivo Sample", currency: "XXX", details: {} })).rejects.toMatchObject({ status: 422 });
  });
  it("can be sent to straight away", async () => {
    const created = await mockApi.createRecipient({ name: "Jo Sample", currency: "EUR", details: { iban: "XX00TEST0000000000" } });
    const quote = await mockApi.createQuote({ sourceCurrency: "GBP", targetCurrency: "EUR", sourceAmount: 20 });
    expect((await mockApi.createTransfer({ quoteId: quote.id, recipientId: created.id })).recipientId).toBe(created.id);
  });
});

/* Brand app (feature/brand-app). Kept as one block at the end of the file. */
import { BalanceSummary, isExpiredQuote } from "./types";

describe("balance summary", () => {
  it("matches the contract and adds the balances up in GBP at the mock's sample rates", async () => {
    const summary = BalanceSummary.parse(await mockApi.getBalanceSummary());
    // 1,840.55 GBP + 312.40 EUR / 1.18 + 75 USD / 1.27 + 0 NGN
    expect(summary.total).toEqual({ amount: 2164.35, currency: "GBP" });
    expect(Number.isNaN(Date.parse(summary.asOf))).toBe(false);
  });
  it("puts the summary first on home", async () => {
    const layout = HomeLayout.parse(await mockApi.getHomeLayout());
    expect(layout.blocks.map((block) => block.type)).toEqual(["SUMMARY", "ACTIVITY", "TASKS", "BALANCES", "CALCULATOR"]);
  });
});

describe("expired quotes", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("lasts 30 minutes, then is refused with 410 and the next quote has a new rate", async () => {
    const quote = await mockApi.createQuote({ sourceCurrency: "USD", targetCurrency: "NGN", sourceAmount: 50 });
    expect(Date.parse(quote.expiresAt) - Date.now()).toBeGreaterThan(29 * 60_000);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.parse(quote.expiresAt) + 1);
    const refused = await mockApi.createTransfer({ quoteId: quote.id, recipientId: "rcp_1" }).catch((reason: unknown) => reason);
    expect(isExpiredQuote(refused)).toBe(true);
    const fresh = await mockApi.createQuote({ sourceCurrency: "USD", targetCurrency: "NGN", sourceAmount: 50 });
    expect(fresh.rate).toBeCloseTo(quote.rate * 0.999, 6);
    expect(Date.parse(fresh.expiresAt)).toBeGreaterThan(Date.now());
    expect((await mockApi.createTransfer({ quoteId: fresh.id, recipientId: "rcp_1" })).quoteId).toBe(fresh.id);
  });
});
