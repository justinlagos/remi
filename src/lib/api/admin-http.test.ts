import { afterEach, describe, expect, it, vi } from "vitest";
import { adminHttpApi } from "./admin-http";
import { ApiError, AuthApiError } from "./types";

/** The admin HTTP client against a stubbed fetch: paths, bodies, validation and error bodies. */
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function stubFetch(respond: (url: string, init: RequestInit) => Response) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => { calls.push({ url, init }); return respond(url, init); }));
  return calls;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("admin sign-in", () => {
  it("posts the password, then the code, and keeps the attempts left from a refusal", async () => {
    const calls = stubFetch((url) => url.endsWith("/login") ? json({ status: "CHALLENGE", challengeId: "c1" }) : json({ attemptsRemaining: 3 }, 422));
    expect(await adminHttpApi.adminLogin({ email: "a@b.test", password: "pw" })).toEqual({ status: "CHALLENGE", challengeId: "c1" });
    const reason = await adminHttpApi.completeAdminLogin({ challengeId: "c1", code: "000000" }).catch((error: unknown) => error);
    expect(reason).toBeInstanceOf(AuthApiError);
    expect(reason).toMatchObject({ status: 422, info: { attemptsRemaining: 3 } });
    expect(calls.map((call) => [call.init.method, call.url])).toEqual([["POST", "/admin/auth/login"], ["POST", "/admin/auth/challenge"]]);
    expect(JSON.parse(calls[1]!.init.body as string)).toEqual({ challengeId: "c1", code: "000000" });
    expect(calls.every((call) => call.init.credentials === "include")).toBe(true);
  });
});

describe("admin data", () => {
  it("sends filters as comma separated query values and decisions as a body", async () => {
    const calls = stubFetch(() => json([]));
    await adminHttpApi.getAdminTransactions({ search: "ada", statuses: ["UNDER_REVIEW", "FAILED"], aml: ["REVIEW"] });
    await adminHttpApi.getAdminUsers("");
    expect(calls.map((call) => call.url)).toEqual(["/admin/transactions?search=ada&statuses=UNDER_REVIEW%2CFAILED&aml=REVIEW", "/admin/users"]);
    stubFetch(() => json({}));
    const reason = await adminHttpApi.decideReview("trf 1", "APPROVE").catch((error: unknown) => error);
    // An empty object is not an AdminTransactionDetail: refused at the boundary.
    expect(reason).toBeInstanceOf(ApiError);
  });

  it("refuses a response that does not match the contract, and reads a failure's message", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    stubFetch(() => json({ cardCharge: "SOMETIMES" }));
    await expect(adminHttpApi.getProviderControls()).rejects.toMatchObject({ message: "The server sent data this app does not understand." });
    expect(logged).toHaveBeenCalled();
    const calls = stubFetch(() => json({ message: "This transfer is not under review." }, 409));
    await expect(adminHttpApi.replayWebhook("trf_1")).rejects.toMatchObject({ status: 409, message: "This transfer is not under review." });
    expect(calls[0]).toMatchObject({ url: "/admin/transactions/trf_1/webhook-replay", init: { method: "POST" } });
  });

  it("patches only the controls it is given", async () => {
    const controls = { cardCharge: "SUCCESS", bankTransfer: "CONFIRM", kyc: "APPROVE", kycDelaySeconds: 6, aml: "REVIEW", payout: "SUCCESS", stepSeconds: 2, agentAvailable: true };
    const calls = stubFetch(() => json(controls));
    expect(await adminHttpApi.setProviderControls({ aml: "REVIEW" })).toEqual(controls);
    expect(calls[0]).toMatchObject({ url: "/admin/provider-controls", init: { method: "PATCH", body: JSON.stringify({ aml: "REVIEW" }) } });
  });
});
