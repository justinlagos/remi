import { describe, expect, it } from "vitest";
import { checkField, cleanValues, displayValue, fieldErrorMessage, validateFields, type FieldRules } from "./field-validation";

const sortCode: FieldRules = { key: "sortCode", label: "Sort code", type: "text", required: true, minLength: 6, maxLength: 6, pattern: "\\d{6}", example: "000000", inputMode: "numeric" };
const iban: FieldRules = { key: "iban", label: "IBAN", type: "text", required: true, minLength: 15, maxLength: 34, pattern: "[A-Z]{2}\\d{2}[A-Z0-9]{11,30}" };
const nickname: FieldRules = { key: "nickname", label: "Nickname", type: "text", required: false, maxLength: 10 };
const bank: FieldRules = { key: "bank", label: "Bank", type: "select", required: true, options: [{ value: "a", label: "Bank A" }] };

describe("checkField", () => {
  it("accepts a value that meets every rule, ignoring surrounding spaces", () => {
    expect(checkField(sortCode, "000000")).toBeNull();
    expect(checkField(sortCode, "  000000 ")).toBeNull();
  });
  it("reports a missing required value, including one that is only spaces", () => {
    expect(checkField(sortCode, "")).toBe("required");
    expect(checkField(sortCode, "   ")).toBe("required");
    expect(checkField(sortCode, undefined)).toBe("required");
  });
  it("lets an optional field stay empty but still checks it when filled", () => {
    expect(checkField(nickname, "")).toBeNull();
    expect(checkField(nickname, "far too long a name")).toBe("tooLong");
  });
  it("checks length before format", () => {
    expect(checkField(sortCode, "123")).toBe("tooShort");
    expect(checkField(sortCode, "1234567")).toBe("tooLong");
    expect(checkField(sortCode, "12ab56")).toBe("format");
  });
  it("matches the pattern against the whole value", () => {
    expect(checkField({ ...sortCode, minLength: undefined, maxLength: undefined }, "0000001")).toBe("format");
    expect(checkField(iban, "XX00TEST0000000000")).toBeNull();
    expect(checkField(iban, "xx00test0000000000")).toBe("format");
  });
  it("does not block the user on a pattern that is not a valid expression", () => {
    expect(checkField({ ...sortCode, pattern: "(" }, "000000")).toBeNull();
  });
  it("only accepts a listed option for a select", () => {
    expect(checkField(bank, "a")).toBeNull();
    expect(checkField(bank, "")).toBe("required");
    expect(checkField(bank, "z")).toBe("option");
  });
});

describe("messages", () => {
  it("names the field and the rule", () => {
    expect(fieldErrorMessage(sortCode, "required")).toBe("Sort code is required");
    expect(fieldErrorMessage(sortCode, "tooShort")).toBe("Sort code must be 6 digits long");
    expect(fieldErrorMessage(sortCode, "tooLong")).toBe("Sort code must be 6 digits long");
    expect(fieldErrorMessage(sortCode, "format")).toBe("Sort code is not in the right format. Example: 000000");
    expect(fieldErrorMessage(iban, "tooShort")).toBe("IBAN must be at least 15 characters long");
    expect(fieldErrorMessage(iban, "tooLong")).toBe("IBAN must be no more than 34 characters long");
    expect(fieldErrorMessage(iban, "format")).toBe("IBAN is not in the right format");
    expect(fieldErrorMessage(bank, "required")).toBe("Choose an option for Bank");
  });
});

describe("validateFields and cleanValues", () => {
  it("returns a message only for the fields with a problem", () => {
    expect(validateFields([sortCode, nickname, bank], { sortCode: "000000", bank: "a" })).toEqual({});
    expect(validateFields([sortCode, nickname, bank], { sortCode: "1" })).toEqual({
      sortCode: "Sort code must be 6 digits long",
      bank: "Choose an option for Bank",
    });
  });
  it("shows the option label for a select and the value itself otherwise", () => {
    expect(displayValue(bank, "a")).toBe("Bank A");
    expect(displayValue(bank, "unknown")).toBe("unknown");
    expect(displayValue(sortCode, "000000")).toBe("000000");
  });
  it("sends trimmed values for described fields only, without empty optional ones", () => {
    expect(cleanValues([sortCode, nickname], { sortCode: " 000000 ", nickname: " ", stray: "x" })).toEqual({ sortCode: "000000" });
  });
});
