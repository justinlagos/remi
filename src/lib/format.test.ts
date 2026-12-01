import { describe, expect, it } from "vitest";
import { currencyName, dayGroup, firstName, formatDate, formatListDate, inSentence, formatMoney, formatRate, formatTime, initials, partOfDay } from "./format";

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
  it("drops the year from list dates in the current year only", () => {
    const now = new Date("2026-11-30T12:00:00");
    expect(formatListDate("2026-11-29T10:00:00", now)).toBe("29 Nov");
    expect(formatListDate("2025-12-31T10:00:00", now)).toBe("31 Dec 2025");
  });
  it("names currencies in sentence case and falls back to the code", () => {
    expect(currencyName("GBP")).toBe("British pound");
    expect(currencyName("NGN")).toBe("Nigerian naira");
    expect(currencyName("USD")).toBe("US dollar");
    expect(currencyName("EUR")).toBe("Euro");
    expect(currencyName("HKD")).toBe("Hong Kong dollar");
    expect(currencyName("not a code")).toBe("not a code");
  });
  it("lowers a label for use inside a sentence, keeping acronyms", () => {
    expect(inSentence("Sort code")).toBe("sort code");
    expect(inSentence("IBAN")).toBe("IBAN");
    expect(inSentence("Account number")).toBe("account number");
  });
  it("takes up to two initials", () => {
    expect(initials("Ada Example")).toBe("AE");
    expect(initials("  single ")).toBe("S");
    expect(initials("One Two Three")).toBe("OT");
  });
});

describe("greeting helpers", () => {
  it("picks the part of the day from the hour", () => {
    expect([4, 11, 12, 17, 18, 23, 0, 3].map(partOfDay)).toEqual(["morning", "morning", "afternoon", "afternoon", "evening", "evening", "evening", "evening"]);
  });
  it("takes the first name", () => {
    expect(firstName("Tola Sample")).toBe("Tola");
    expect(firstName("  Ada  ")).toBe("Ada");
    expect(firstName("")).toBe("");
  });
  it("formats a time as hours and minutes", () => {
    expect(formatTime("2026-11-30T09:05:00")).toBe("09:05");
  });
});

describe("dayGroup", () => {
  const now = new Date("2026-12-01T19:00:00");
  it("puts today and yesterday in their own groups", () => {
    expect(dayGroup("2026-12-01T08:00:00", now)).toMatchObject({ key: "today", kind: "TODAY" });
    expect(dayGroup("2026-11-30T23:30:00", now)).toMatchObject({ key: "yesterday", kind: "YESTERDAY" });
  });
  it("groups older items by month, with the year only when it is not this year", () => {
    expect(dayGroup("2026-11-23T10:00:00", now)).toMatchObject({ kind: "MONTH", month: "November" });
    expect(dayGroup("2026-11-02T10:00:00", now).key).toBe(dayGroup("2026-11-23T10:00:00", now).key);
    expect(dayGroup("2025-12-31T10:00:00", now)).toMatchObject({ kind: "MONTH", month: "December 2025" });
  });
});
