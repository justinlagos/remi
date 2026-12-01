import { describe, expect, it } from "vitest";
import { afterLoginPath, loginPath, safeNextPath } from "./safe-redirect";

describe("safeNextPath", () => {
  it("keeps paths on this site, with query and hash", () => {
    expect(safeNextPath("/home")).toBe("/home");
    expect(safeNextPath("/transactions/act_1")).toBe("/transactions/act_1");
    expect(safeNextPath("/send?recipient=rcp_1&amount=50")).toBe("/send?recipient=rcp_1&amount=50");
    expect(safeNextPath("/transactions/trf_1#details")).toBe("/transactions/trf_1#details");
    expect(safeNextPath("/")).toBe("/");
  });

  it("rejects empty values", () => {
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
    expect(safeNextPath("")).toBeNull();
  });

  it("rejects absolute and scheme URLs", () => {
    for (const value of ["https://evil.example", "http://evil.example/home", "javascript:alert(1)", "data:text/html,x", "mailto:a@example.com", "evil.example", "home", "./home", "../home", "?next=/home", " /home"]) {
      expect(safeNextPath(value), value).toBeNull();
    }
  });

  it("rejects protocol-relative and backslash forms", () => {
    for (const value of ["//evil.example", "//evil.example/home", "///evil.example", "/\\evil.example", "/\\/evil.example", "\\\\evil.example", "/home\\..\\evil", "/\\"]) {
      expect(safeNextPath(value), value).toBeNull();
    }
  });

  it("rejects control characters that browsers strip", () => {
    for (const value of ["/\t/evil.example", "/\n/evil.example", "/\r/evil.example", "/home\u0000", "/home\u007f"]) {
      expect(safeNextPath(value), JSON.stringify(value)).toBeNull();
    }
  });

  it("keeps an encoded slash or a URL inside the query as plain data", () => {
    expect(safeNextPath("/%2F%2Fevil.example")).toBe("/%2F%2Fevil.example");
    expect(safeNextPath("/home?from=https://evil.example")).toBe("/home?from=https://evil.example");
  });

  it("normalises dot segments but stays on this site", () => {
    expect(safeNextPath("/a/../../home")).toBe("/home");
  });

  it("rejects dot segments that collapse into a protocol-relative URL", () => {
    for (const value of ["/.//evil.example", "/a/..//evil.example", "/./%2e%2e//evil.example"]) expect(safeNextPath(value), value).toBeNull();
  });

  it("does not return to an auth screen", () => {
    for (const value of ["/login", "/login?next=/home", "/login/verify", "/register"]) expect(safeNextPath(value), value).toBeNull();
    expect(safeNextPath("/logins")).toBe("/logins");
  });
});

describe("afterLoginPath and loginPath", () => {
  it("falls back to home", () => {
    expect(afterLoginPath("https://evil.example")).toBe("/remi");
    expect(afterLoginPath(null)).toBe("/remi");
    expect(afterLoginPath("/recipients")).toBe("/recipients");
  });
  it("builds a login URL that round-trips the path", () => {
    const url = new URL(loginPath("/send?recipient=rcp_1&amount=50"), "http://localhost");
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("next")).toBe("/send?recipient=rcp_1&amount=50");
    expect(loginPath("//evil.example")).toBe("/login");
    expect(loginPath(null)).toBe("/login");
  });
});
