import { describe, expect, it } from "vitest";
import { marketingEn, mt } from "./marketing.en";

const entries = Object.entries(marketingEn);

/**
 * Guard rails for regulated marketing copy. These catch the wording the brief and
 * docs/COMPLIANCE-UX.md rule out; they do not replace the client's compliance review.
 */
const BANNED: RegExp[] = [
  /\bcheapest\b/i, /\bfree\b/i, /\bfee-free\b/i, /\bno fees?\b/i, /\bzero (cost|fee)/i,
  /\binstant(ly)?\b/i, /\btrusted by\b/i, /\bbank-beating\b/i,
  /\bbest\b/i, /\bfastest\b/i, /\bsave (up to|money)\b/i, /\bmid-market\b/i, /\breal (exchange )?rate\b/i,
  /\bauthori[sz]ed\b/i, /\bregulated\b/i, /\blicensed\b/i, /\bFSCS\b/,
  /\bbank account\b.*\bbalance/i, /\bbalance\b.*\bbank account\b/i,
];

describe("marketing copy", () => {
  it("uses no em dashes or en dashes", () => {
    const offenders = entries.filter(([, text]) => /[–—]/.test(text)).map(([key]) => key);
    expect(offenders).toEqual([]);
  });

  it("makes none of the banned claims", () => {
    const offenders = entries.flatMap(([key, text]) => BANNED.filter((pattern) => pattern.test(text)).map((pattern) => `${key}: ${pattern}`));
    expect(offenders).toEqual([]);
  });

  it("only says guarantee to deny one", () => {
    const uses = entries.filter(([, text]) => /guarantee/i.test(text));
    expect(uses.length).toBeGreaterThan(0);
    for (const [, text] of uses) expect(text).toMatch(/not a guarantee/);
  });

  it("marks client-supplied content with [client]", () => {
    const placeholders = entries.filter(([key]) => /placeholder|regulatory\.body|company\.body/.test(key) && key !== "placeholder.label");
    expect(placeholders.length).toBeGreaterThan(5);
    for (const [key, text] of placeholders) expect(text, key).toContain("[client]");
  });
});

describe("mt", () => {
  it("returns the copy for a key", () => expect(mt("nav.signUp")).toBe("Sign up"));
  it("fills every occurrence of a value", () => {
    expect(mt("calc.rateValue", { source: "GBP", rate: "2,000", target: "NGN" })).toBe("1 GBP = 2,000 NGN");
    expect(mt("legalPage.placeholder", { document: "terms of use" })).toContain("[client]'s terms of use must be supplied");
  });
  it("leaves unknown placeholders alone", () => expect(mt("calc.rateValue", { source: "GBP" })).toBe("1 GBP = {rate} {target}"));
});
