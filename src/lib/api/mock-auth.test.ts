import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi, mockDemo } from "./mock";
import { resetMockStore } from "./mock-store";
import { AuthApiError, AuthAuthenticated, AuthChallenge, AuthResult, Session, isUnauthenticated } from "./types";

/**
 * Runs in Node, where the mock keeps its signed-in flag in memory (there is no
 * sessionStorage). Each test starts signed out and uses its own account, because
 * failed attempts are counted per account.
 */
let email = "";
let accounts = 0;

async function startLogin(address = email) {
  const result = await mockApi.login({ email: address, password: mockDemo.password });
  if (result.status !== "CHALLENGE") throw new Error("expected a challenge");
  return result;
}

const failure = (promise: Promise<unknown>) => promise.then(() => { throw new Error("expected a failure"); }, (reason: unknown) => reason);

beforeEach(async () => {
  email = `account${++accounts}@example.com`;
  resetMockStore();
  await mockApi.logout();
});

describe("session", () => {
  it("fails with 401 when signed out", async () => {
    const failure = await mockApi.getSession().catch((reason: unknown) => reason);
    expect(failure).toMatchObject({ name: "ApiError", status: 401 });
    expect(isUnauthenticated(failure)).toBe(true);
  });
});

describe("login", () => {
  it("answers a well-formed email and the demo password with a code challenge", async () => {
    const result = AuthResult.parse(await mockApi.login({ email, password: mockDemo.password }));
    const challenge = AuthChallenge.parse(result);
    expect(challenge.challengeId).not.toBe("");
    expect(challenge.destinationHint).not.toBe("");
    // A challenge alone does not sign anyone in.
    await expect(mockApi.getSession()).rejects.toMatchObject({ status: 401 });
  });
  it("rejects a wrong password with 401, a clear message and the attempts left", async () => {
    const reason = await failure(mockApi.login({ email, password: "not-the-password" }));
    expect(reason).toBeInstanceOf(AuthApiError);
    expect(reason).toMatchObject({ status: 401, message: "That email or password is not right.", info: { attemptsRemaining: 4 } });
    await expect(mockApi.getSession()).rejects.toMatchObject({ status: 401 });
  });
  it("rejects a malformed email or an empty password with 422", async () => {
    await expect(mockApi.login({ email: "not-an-email", password: mockDemo.password })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.login({ email, password: "" })).rejects.toMatchObject({ status: 422 });
  });
});

describe("challenge", () => {
  it("signs in with the demo code and opens the session as the demo user", async () => {
    const { challengeId } = await startLogin();
    const result = AuthAuthenticated.parse(await mockApi.completeChallenge({ challengeId, code: mockDemo.code }));
    expect(result.session).toEqual(Session.parse(await mockApi.getSession()));
    expect(result.session.user).toEqual({ id: "usr_1", name: "Tola Sample", email: "sample.user@example.com" });
  });
  it("rejects a wrong code with 422, stays signed out, and still accepts the right code", async () => {
    const { challengeId } = await startLogin();
    await expect(mockApi.completeChallenge({ challengeId, code: "000000" })).rejects.toMatchObject({ status: 422, message: "That code is not right." });
    await expect(mockApi.getSession()).rejects.toMatchObject({ status: 401 });
    await expect(mockApi.completeChallenge({ challengeId, code: mockDemo.code })).resolves.toMatchObject({ status: "AUTHENTICATED" });
  });
  it("rejects an unknown challenge with 404, and a used one cannot be replayed", async () => {
    await expect(mockApi.completeChallenge({ challengeId: "chl_nope", code: mockDemo.code })).rejects.toMatchObject({ status: 404 });
    const { challengeId } = await startLogin();
    await mockApi.completeChallenge({ challengeId, code: mockDemo.code });
    await mockApi.logout();
    await expect(mockApi.completeChallenge({ challengeId, code: mockDemo.code })).rejects.toMatchObject({ status: 404 });
  });
  it("rejects an empty code with 422", async () => {
    const { challengeId } = await startLogin();
    await expect(mockApi.completeChallenge({ challengeId, code: "" })).rejects.toMatchObject({ status: 422 });
  });
});

describe("register", () => {
  const details = (address = email) => ({ name: "Test Person", email: address, phone: "+447700900456", country: "GB", password: "long-enough-1" });

  it("asks for an email code, then a phone code, then signs the new account in", async () => {
    const first = AuthChallenge.parse(await mockApi.register(details()));
    expect(first).toMatchObject({ method: "EMAIL", destinationHint: `a\u2022\u2022\u2022@example.com` });
    await expect(mockApi.getSession()).rejects.toMatchObject({ status: 401 });
    await expect(mockApi.completeChallenge({ challengeId: first.challengeId, code: "000000" })).rejects.toMatchObject({ status: 422, info: { attemptsRemaining: 4 } });
    const second = AuthChallenge.parse(await mockApi.completeChallenge({ challengeId: first.challengeId, code: mockDemo.code }));
    expect(second).toMatchObject({ method: "SMS", destinationHint: "\u2022\u2022\u2022\u2022 \u2022\u2022\u2022 456" });
    expect(second.challengeId).not.toBe(first.challengeId);
    // The email code cannot be used twice.
    await expect(mockApi.completeChallenge({ challengeId: first.challengeId, code: mockDemo.code })).rejects.toMatchObject({ status: 404 });
    await expect(mockApi.getSession()).rejects.toMatchObject({ status: 401 });
    const done = AuthAuthenticated.parse(await mockApi.completeChallenge({ challengeId: second.challengeId, code: mockDemo.code }));
    expect(done.session.user).toMatchObject({ name: "Test Person", email });
    expect(Session.parse(await mockApi.getSession()).user.email).toBe(email);
    // Both are verified, so the new account starts at BASIC, with no PIN and no authenticator.
    expect(await mockApi.getKyc()).toMatchObject({ tier: "BASIC", status: "NOT_STARTED" });
    expect(await mockApi.getSecurity()).toMatchObject({ pinSet: false, mfa: { enabled: false } });
    expect(await mockApi.getRecipients()).toEqual([]);
    expect((await mockApi.getActivities()).items).toEqual([]);
    expect((await mockApi.getPaymentMethods()).map((method) => method.label)).toEqual(["Bank transfer"]);
    // Logging in again with that email signs in as the new account.
    await mockApi.logout();
    const { challengeId } = await startLogin();
    expect((await mockApi.completeChallenge({ challengeId, code: mockDemo.code })).status).toBe("AUTHENTICATED");
    expect((await mockApi.getSession()).user.name).toBe("Test Person");
  });
  it("refuses an email that already has an account with 409", async () => {
    await expect(mockApi.register(details("sample.user@example.com"))).rejects.toMatchObject({ status: 409 });
  });
  it("rejects a short password, a bad email, a blank name, a bad phone or country with 422", async () => {
    await expect(mockApi.register({ ...details(), password: "short" })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.register({ ...details(), email: "nope" })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.register({ ...details(), name: "   " })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.register({ ...details(), phone: "07700900456" })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.register({ ...details(), country: "GBR" })).rejects.toMatchObject({ status: 422 });
    await expect(mockApi.getSession()).rejects.toMatchObject({ status: 401 });
  });
});

describe("logout", () => {
  it("closes the session", async () => {
    const { challengeId } = await startLogin();
    await mockApi.completeChallenge({ challengeId, code: mockDemo.code });
    Session.parse(await mockApi.getSession());
    await expect(mockApi.logout()).resolves.toBeUndefined();
    await expect(mockApi.getSession()).rejects.toMatchObject({ status: 401 });
  });
});

describe("lockout", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("warns with the attempts left, then locks on the fifth wrong password", async () => {
    for (const left of [4, 3, 2, 1]) {
      await expect(mockApi.login({ email, password: "wrong" })).rejects.toMatchObject({ status: 401, info: { attemptsRemaining: left } });
    }
    const locked = await failure(mockApi.login({ email, password: "wrong" }));
    expect(locked).toMatchObject({ status: 423 });
    expect(Date.parse((locked as AuthApiError).info.lockedUntil ?? "")).toBeGreaterThan(Date.now());
    // While locked even the right password is refused, without saying whether it was right.
    await expect(mockApi.login({ email, password: mockDemo.password })).rejects.toMatchObject({ status: 423 });
    // Accounts are locked one by one, and the email is matched without regard to case.
    await expect(mockApi.login({ email: email.toUpperCase(), password: mockDemo.password })).rejects.toMatchObject({ status: 423 });
    await expect(startLogin(`other.${email}`)).resolves.toMatchObject({ status: "CHALLENGE" });
  });

  it("counts wrong passwords and wrong codes together, and drops the challenge when it locks", async () => {
    await expect(mockApi.login({ email, password: "wrong" })).rejects.toMatchObject({ status: 401, info: { attemptsRemaining: 4 } });
    const { challengeId } = await startLogin();
    for (const left of [3, 2, 1]) {
      await expect(mockApi.completeChallenge({ challengeId, code: "000000" })).rejects.toMatchObject({ status: 422, info: { attemptsRemaining: left } });
    }
    await expect(mockApi.completeChallenge({ challengeId, code: "000000" })).rejects.toMatchObject({ status: 423 });
    await expect(mockApi.completeChallenge({ challengeId, code: mockDemo.code })).rejects.toMatchObject({ status: 404 });
    await expect(mockApi.getSession()).rejects.toMatchObject({ status: 401 });
  });

  it("resets the count after a full sign-in", async () => {
    for (let i = 0; i < 4; i++) await expect(mockApi.login({ email, password: "wrong" })).rejects.toMatchObject({ status: 401 });
    const { challengeId } = await startLogin();
    await mockApi.completeChallenge({ challengeId, code: mockDemo.code });
    await mockApi.logout();
    await expect(mockApi.login({ email, password: "wrong" })).rejects.toMatchObject({ status: 401, info: { attemptsRemaining: 4 } });
  });

  it("unlocks once the lock time has passed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (let i = 0; i < 5; i++) await mockApi.login({ email, password: "wrong" }).catch(() => undefined);
    await expect(mockApi.login({ email, password: mockDemo.password })).rejects.toMatchObject({ status: 423 });
    vi.setSystemTime(Date.now() + mockDemo.lockMinutes * 60_000 + 1000);
    await expect(startLogin()).resolves.toMatchObject({ status: "CHALLENGE" });
  });
});

describe("resend code", () => {
  it("sends the same challenge again, by text message or by email", async () => {
    const first = await startLogin();
    expect(first.method).toBe("SMS");
    const again = AuthChallenge.parse(await mockApi.resendChallenge({ challengeId: first.challengeId }));
    expect(again).toMatchObject({ challengeId: first.challengeId, method: "SMS" });
    const byEmail = AuthChallenge.parse(await mockApi.resendChallenge({ challengeId: first.challengeId, method: "EMAIL" }));
    expect(byEmail.method).toBe("EMAIL");
    expect(byEmail.destinationHint).toBe("a\u2022\u2022\u2022@example.com");
    expect(byEmail.destinationHint).not.toContain(email);
    await expect(mockApi.completeChallenge({ challengeId: first.challengeId, code: mockDemo.code })).resolves.toMatchObject({ status: "AUTHENTICATED" });
  });
  it("limits how many codes can be requested", async () => {
    const { challengeId } = await startLogin();
    for (let i = 0; i < mockDemo.maxResends; i++) await mockApi.resendChallenge({ challengeId });
    await expect(mockApi.resendChallenge({ challengeId })).rejects.toMatchObject({ status: 429 });
  });
  it("refuses an unknown challenge and a locked account", async () => {
    await expect(mockApi.resendChallenge({ challengeId: "chl_nope" })).rejects.toMatchObject({ status: 404 });
    const { challengeId } = await startLogin();
    for (let i = 0; i < 5; i++) await mockApi.completeChallenge({ challengeId, code: "000000" }).catch(() => undefined);
    await expect(mockApi.resendChallenge({ challengeId })).rejects.toMatchObject({ status: 404 });
  });
});
