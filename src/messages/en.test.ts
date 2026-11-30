import { describe, expect, it } from "vitest";
import { en, t } from "./en";

const entries = Object.entries(en);

/**
 * Brand voice for the product copy (brand standards, "Say what matters"): never promise
 * speed, safety or savings, and use the plain wording the guideline asks for. These catch
 * the obvious cases; they do not replace a copy review.
 */
const PROMISES: RegExp[] = [
  /\binstant(ly)?\b/i, /\bin seconds\b/i, /\bfastest\b/i, /\bguaranteed?\b/i,
  /\b(keep|kept|keeps) (your )?(money )?safe\b/i, /\bsafe(ly)?\b/i, /\bsecure(ly)?\b/i,
  /\bsavings?\b/i, /\bsave (up to|money|on)\b/i, /\bcheapest\b/i, /\bfree\b/i,
];
/** "Avoid" column of the guideline's voice table. */
const AVOID: RegExp[] = [/\binitiate\b/i, /\btransaction unsuccessful\b/i, /\bbeneficiary\b/i, /\bdisbursement\b/i, /\bfunds\b/i];

describe("app copy", () => {
  it("uses no em dashes or en dashes", () => {
    expect(entries.filter(([, text]) => /[–—]/.test(text)).map(([key]) => key)).toEqual([]);
  });
  it("promises no speed, safety or savings", () => {
    const offenders = entries.flatMap(([key, text]) => PROMISES.filter((pattern) => pattern.test(text)).map((pattern) => `${key}: ${pattern}`));
    expect(offenders).toEqual([]);
  });
  it("uses the guideline's wording instead of the words it avoids", () => {
    const offenders = entries.flatMap(([key, text]) => AVOID.filter((pattern) => pattern.test(text)).map((pattern) => `${key}: ${pattern}`));
    expect(offenders).toEqual([]);
    expect(t("nav.send")).toBe("Send money");
    expect(t("send.review.failed")).toBe("Your transfer could not be completed.");
    expect(t("tx.processing")).toBe("Your transfer is being processed.");
    expect(t("addRecipient.details.title")).toBe("Recipient details");
  });
});

describe("t", () => {
  it("fills every occurrence of a value", () => {
    expect(t("send.rateChanged.compare", { source: "GBP", target: "NGN", before: "2,000", after: "1,998" }))
      .toBe("It was 1 GBP = 2,000 NGN. It is now 1 GBP = 1,998 NGN.");
  });
  it("leaves unknown placeholders alone", () => expect(t("send.amount.rateValue", { source: "GBP" })).toBe("1 GBP = {rate} {target}"));
});
