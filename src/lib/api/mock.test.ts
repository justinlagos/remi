import { describe, expect, it } from "vitest";
import { z } from "zod";
import { mockApi } from "./mock";
import { Activity, ActivityPage, ApiError, Balance, HomeLayout, Quote, Recipient, Session, Transfer } from "./types";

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
