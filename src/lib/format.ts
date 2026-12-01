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

/** A date in a list: "29 Nov" within the current year, "29 Nov 2025" otherwise. */
export function formatListDate(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) }).format(date);
}

/**
 * Where a dated item sits in a list grouped by day: today, yesterday, or its month ("November",
 * or "November 2025" in an earlier year). Days are the user's own calendar days.
 */
export function dayGroup(iso: string, now = new Date()): { key: string; kind: "TODAY" | "YESTERDAY" | "MONTH"; month: string } {
  const date = new Date(iso);
  const day = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const sameYear = date.getFullYear() === now.getFullYear();
  const month = new Intl.DateTimeFormat(LOCALE, { month: "long", ...(sameYear ? {} : { year: "numeric" }) }).format(date);
  if (day(date) === day(now)) return { key: "today", kind: "TODAY", month };
  if (day(date) === day(yesterday)) return { key: "yesterday", kind: "YESTERDAY", month };
  return { key: `${date.getFullYear()}-${date.getMonth()}`, kind: "MONTH", month };
}

/** Hours and minutes in the user's time zone, such as "14:05". */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** The part of a greeting that depends on the hour: 4 to 11 morning, 12 to 17 afternoon, otherwise evening. */
export function partOfDay(hour: number): "morning" | "afternoon" | "evening" {
  if (hour >= 4 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  return "evening";
}

/** First word of a full name, for greetings. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join("");
}

/**
 * Display name of a currency in sentence case, such as "British pound" or "US dollar", to match
 * the balance names. Intl writes the unit in title case ("British Pound"), so the last word is
 * lowered; names and acronyms before it keep their capitals. Falls back to the code.
 */
export function currencyName(code: string): string {
  let name: string;
  try {
    name = new Intl.DisplayNames([LOCALE], { type: "currency" }).of(code) ?? code;
  } catch {
    return code;
  }
  if (name === code) return code;
  const words = name.split(" ");
  if (words.length < 2) return name;
  const last = words.pop()!;
  return [...words, last === last.toUpperCase() ? last : last.toLowerCase()].join(" ");
}

/**
 * A label as it reads inside a sentence: "Sort code" becomes "sort code", while acronyms such
 * as "IBAN" keep their capitals.
 */
export function inSentence(label: string): string {
  return /^[A-Z][a-z]/.test(label) ? label[0]!.toLowerCase() + label.slice(1) : label;
}
