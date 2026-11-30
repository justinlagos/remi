import type { Money } from "./api/types";

const LOCALE = "en-GB";

export function formatMoney(money: Money, options: { sign?: "IN" | "OUT" } = {}): string {
  const text = new Intl.NumberFormat(LOCALE, {
    style: "currency", currency: money.currency, currencyDisplay: "code",
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(money.amount).replace(/^([A-Z]{3})\s?(.*)$/, "$2 $1");
  return options.sign === "IN" ? `+ ${text}` : text;
}

export function formatNumber(value: number, digits = 2): string {
  return new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
}

export function formatRate(rate: number): string {
  return new Intl.NumberFormat(LOCALE, { maximumSignificantDigits: 6 }).format(rate);
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join("");
}

/** Display name of a currency, such as "British Pound". Falls back to the code. */
export function currencyName(code: string): string {
  try {
    return new Intl.DisplayNames([LOCALE], { type: "currency" }).of(code) ?? code;
  } catch {
    return code;
  }
}
