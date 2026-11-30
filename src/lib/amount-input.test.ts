import { describe, expect, it } from "vitest";
import { groupAmount, parseAmountInput } from "./amount-input";

describe("groupAmount", () => {
  it("adds thousands separators to the whole number", () => {
    expect(groupAmount("198500.00")).toBe("198,500.00");
    expect(groupAmount("1500")).toBe("1,500");
    expect(groupAmount("1234567.5")).toBe("1,234,567.5");
    expect(groupAmount("100")).toBe("100");
  });
  it("keeps the decimals exactly as given, never rounding", () => {
    expect(groupAmount("1000.")).toBe("1,000.");
    expect(groupAmount("24.59")).toBe("24.59");
    expect(groupAmount("0.2")).toBe("0.2");
  });
  it("accepts text that is grouped already", () => {
    expect(groupAmount("198,500.00")).toBe("198,500.00");
  });
  it("leaves empty and half-typed text alone", () => {
    expect(groupAmount("")).toBe("");
    expect(groupAmount(".5")).toBe(".5");
  });
});

describe("parseAmountInput", () => {
  it("passes plain amounts through", () => {
    expect(parseAmountInput("100")).toBe("100");
    expect(parseAmountInput("100.75")).toBe("100.75");
    expect(parseAmountInput("")).toBe("");
    expect(parseAmountInput("0.")).toBe("0.");
  });
  it("drops thousands separators", () => {
    expect(parseAmountInput("198,500.00")).toBe("198500.00");
    expect(parseAmountInput("1,000")).toBe("1000");
    expect(parseAmountInput("1,000,000")).toBe("1000000");
    expect(parseAmountInput("1 000")).toBe("1000");
  });
  it("keeps up with separators typed one key at a time, and with a grouped figure being edited", () => {
    expect(parseAmountInput("1,000,0")).toBe("10000");
    expect(parseAmountInput("12,345,")).toBe("12345");
    expect(parseAmountInput("1,5000")).toBe("15000");
    expect(parseAmountInput("198,50.00")).toBe("19850.00");
  });
  it("reads a single comma before one or two digits as a decimal comma", () => {
    expect(parseAmountInput("12,5")).toBe("12.5");
    expect(parseAmountInput("12,50")).toBe("12.50");
    expect(parseAmountInput("12,")).toBe("12.");
  });
  it("refuses anything that is not an amount with at most two decimals", () => {
    expect(parseAmountInput("1.234")).toBeNull();
    expect(parseAmountInput("abc")).toBeNull();
    expect(parseAmountInput("1,2,3.4.5")).toBeNull();
    expect(parseAmountInput("-5")).toBeNull();
    expect(parseAmountInput("1.2.3")).toBeNull();
  });
  it("reads back what groupAmount wrote", () => {
    for (const text of ["198500.00", "1500", "24.59", "1000000"]) expect(parseAmountInput(groupAmount(text))).toBe(text);
  });
});
