import { afterEach, describe, expect, it, vi } from "vitest";
import { httpApi } from "./http";
import { ApiError, PaymentApiError, type AgentEvent } from "./types";

/** The HTTP client against a stubbed fetch: paths, error bodies and the streamed agent reply. */
afterEach(() => { vi.unstubAllGlobals(); });

function stubFetch(respond: (url: string, init: RequestInit) => Response) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => { calls.push({ url, init }); return respond(url, init); }));
  return calls;
}

describe("confirmPaymentIntent", () => {
  it("posts the hash, PIN and code, and turns a refusal into a PaymentApiError", async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({ code: "PIN_INVALID", attemptsRemaining: 2, message: "That PIN is not right." }), { status: 401 }));
    const reason = await httpApi.confirmPaymentIntent({ intentId: "int 1", confirmationHash: "h_1", pin: "1234", mfaCode: "123456" }).catch((error: unknown) => error);
    expect(reason).toBeInstanceOf(PaymentApiError);
    expect(reason).toMatchObject({ status: 401, message: "That PIN is not right.", info: { code: "PIN_INVALID", attemptsRemaining: 2 } });
    expect(calls[0]!.url).toBe("/payment-intents/int%201/confirm");
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({ confirmationHash: "h_1", pin: "1234", mfaCode: "123456" });
    expect(calls[0]!.init.credentials).toBe("include");
  });
  it("keeps other failures as plain ApiErrors", async () => {
    stubFetch(() => new Response("oops", { status: 500 }));
    const reason = await httpApi.confirmPaymentIntent({ intentId: "int_1", confirmationHash: "h", pin: "1234" }).catch((error: unknown) => error);
    expect(reason).toBeInstanceOf(ApiError);
    expect(reason).not.toBeInstanceOf(PaymentApiError);
  });
});

describe("submitKyc", () => {
  it("sends multipart form data without a JSON content type", async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({
      tier: "BASIC", status: "IN_REVIEW", limits: { perTransfer: { amount: 200, currency: "USD" }, monthly: { amount: 1000, currency: "USD" } },
      usage: { thisMonth: { amount: 0, currency: "USD" }, remainingThisMonth: { amount: 1000, currency: "USD" } }, next: null, rejectionReason: null,
    })));
    await httpApi.submitKyc({ documentType: "PASSPORT", document: new Blob(["d"]), selfie: new Blob(["s"]) });
    const { init } = calls[0]!;
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("documentType")).toBe("PASSPORT");
    expect((init.headers as Record<string, string>)["content-type"]).toBeUndefined();
  });
});

describe("sendAgentMessage", () => {
  it("reads each data line of the event stream as an AgentEvent", async () => {
    const message = { id: "msg_1", role: "REMI", createdAt: "2026-12-01T10:00:00Z", parts: [{ type: "TEXT", text: "Hi" }] };
    const lines = [`data: ${JSON.stringify({ type: "TEXT", delta: "H" })}\n`, `\ndata: ${JSON.stringify({ type: "TEXT", delta: "i" })}\n\n`, `data: ${JSON.stringify({ type: "DONE", message })}`];
    const calls = stubFetch(() => new Response(new ReadableStream({
      start(controller) { for (const line of lines) controller.enqueue(new TextEncoder().encode(line)); controller.close(); },
    }), { headers: { "content-type": "text/event-stream" } }));
    const events: AgentEvent[] = [];
    for await (const event of httpApi.sendAgentMessage({ threadId: "thr_1", text: "Hello", value: "yes" })) events.push(event);
    expect(events.map((event) => event.type)).toEqual(["TEXT", "TEXT", "DONE"]);
    expect(calls[0]!.url).toBe("/agent/threads/thr_1/messages");
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({ text: "Hello", value: "yes" });
  });
  it("refuses an event that does not match the contract", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    stubFetch(() => new Response(`data: ${JSON.stringify({ type: "CARD", card: { kind: "UNKNOWN" } })}\n`));
    const read = async () => { for await (const event of httpApi.sendAgentMessage({ threadId: "thr_1", text: "Hi" })) void event; };
    await expect(read()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("subscribeTransfer", () => {
  it("polls the transfer every 2 seconds when there is no EventSource", async () => {
    vi.useFakeTimers();
    const detail = (status: string) => ({
      id: "trf_1", status, channel: "CLASSIC", createdAt: "2026-12-01T10:00:00Z", updatedAt: `2026-12-01T10:00:0${status === "PAID_IN" ? 2 : 0}Z`,
      recipient: { id: "rcp_1", name: "Ada Example", nickname: null, currency: "NGN", country: "NG", payoutType: "BANK", bankName: "Sample Bank", accountEnding: "4821", verifiedName: true },
      sourceAmount: { amount: 50, currency: "GBP" }, targetAmount: { amount: 98650, currency: "NGN" }, fee: { total: 0.53, items: [] }, rate: 2000,
      charge: { amount: 50, currency: "GBP" }, paymentMethod: { id: "pm_1", type: "CARD", label: "Visa ending 4242", brand: "Visa", last4: "4242", expires: "12/29", isDefault: true },
      reference: null, timeline: [], bankTransfer: null, issue: null, refund: null, estimatedArrival: null, trackingUrl: null, canCancel: false, canRepeat: false,
    });
    let status = "CREATED";
    stubFetch(() => new Response(JSON.stringify(detail(status))));
    vi.stubGlobal("EventSource", undefined);
    const seen: string[] = [];
    const stop = httpApi.subscribeTransfer("trf_1", (transfer) => seen.push(transfer.status));
    await vi.advanceTimersByTimeAsync(10);
    status = "PAID_IN";
    await vi.advanceTimersByTimeAsync(2000);
    stop();
    status = "CONVERTING";
    await vi.advanceTimersByTimeAsync(4000);
    vi.useRealTimers();
    expect(seen).toEqual(["CREATED", "PAID_IN"]);
  });
});
