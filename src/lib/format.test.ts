import { describe, expect, it } from "vitest";
import { currencyName, formatDate, formatMoney, formatRate, initials } from "./format";

describe("formatMoney", () => {
  it("puts the currency code after the amount with two decimals", () => {
    expect(formatMoney({ amount: 100, currency: "GBP" })).toBe("100.00 GBP");
    expect(formatMoney({ amount: 198500, currency: "NGN" })).toBe("198,500.00 NGN");
  });
  it("marks incoming amounts with a plus", () => {
    expect(formatMoney({ amount: 500, currency: "GBP" }, { sign: "IN" })).toBe("+ 500.00 GBP");
    expect(formatMoney({ amount: 500, currency: "GBP" }, { sign: "OUT" })).toBe("500.00 GBP");
  });
});

describe("helpers", () => {
  it("formats rates to six significant digits", () => expect(formatRate(1.2345678)).toBe("1.23457"));
  it("formats dates for en-GB", () => expect(formatDate("2026-11-30T10:00:00.000Z")).toBe("30 Nov 2026"));
  it("names currencies and falls back to the code", () => {
    expect(currencyName("GBP")).toBe("British Pound");
    expect(currencyName("not a code")).toBe("not a code");
  });
  it("takes up to two initials", () => {
    expect(initials("Ada Example")).toBe("AE");
    expect(initials("  single ")).toBe("S");
    expect(initials("One Two Three")).toBe("OT");
  });
});
